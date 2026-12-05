import mongoose from 'mongoose'
import AiReview from '../models/AiReview.js'
import Battle from '../models/Battle.js'
import PracticeSubmission from '../models/PracticeSubmission.js'
import AppError from '../utils/AppError.js'
import { normalizeRoomCode } from '../utils/roomCode.js'
import { geminiQuotaLeft } from '../services/ai/gemini.js'
import { queuePosition, queuePracticeReview, retryReview } from '../services/ai/reviewQueue.js'

/*
  AI Code Review (M9).
  Battle reviews: a player sees only their own; the battle's host and admins see every review.
  Practice reviews: only your own, at most PRACTICE_DAILY_LIMIT a day.
*/
export const PRACTICE_DAILY_LIMIT = 5
const REVIEWABLE_PRACTICE_VERDICTS = ['accepted', 'wrong_answer']

const toClient = (review) => ({ ...review.toPublic(), queuePosition: review.status === 'pending' ? queuePosition(review._id) : null })

async function loadEndedBattle(rawCode) {
  const battle = await Battle.findOne({ code: normalizeRoomCode(rawCode) }).select('code host status participants.user')
  if (!battle) throw new AppError(404, 'No battle found with this code')
  if (battle.status !== 'ended') throw new AppError(400, 'AI reviews are written after the battle ends')
  return battle
}

// The host of the battle and admins see every review
const canSeeAll = (battle, user) => user.role === 'admin' || battle.host.equals(user._id)

// GET /api/rooms/:code/reviews[?userId=]
// Returns { reviews, canSeeAll, aiAvailable }. A player gets only their own review.
export async function getBattleReviews(req, res) {
  const battle = await loadEndedBattle(req.params.code)
  const all = canSeeAll(battle, req.user)
  const isPlayer = Boolean(battle.findParticipant(req.user._id))
  if (!all && !isPlayer) throw new AppError(403, 'Only the players, the host and admins can see these reviews')

  let userId = req.query.userId ? String(req.query.userId) : null
  if (userId && !mongoose.isValidObjectId(userId)) throw new AppError(400, 'Invalid user id')
  if (!all) {
    if (userId && userId !== req.user._id.toString()) throw new AppError(403, 'You can only see your own review')
    userId = req.user._id.toString()
  }

  const filter = { kind: 'battle', battle: battle._id, ...(userId && { user: userId }) }
  const reviews = await AiReview.find(filter)
  res.json({ reviews: reviews.map(toClient), canSeeAll: all, aiAvailable: geminiQuotaLeft() })
}

// POST /api/rooms/:code/reviews/retry  ("Try again", the player's own failed review)
export async function retryBattleReview(req, res) {
  const battle = await loadEndedBattle(req.params.code)
  const review = await AiReview.findOne({ kind: 'battle', battle: battle._id, user: req.user._id })
  if (!review) throw new AppError(404, 'You have no review in this battle (no submission)')
  if (review.status !== 'failed') return res.json({ review: toClient(review) })
  const retried = await retryReview(review)
  res.json({ review: toClient(retried ?? review) })
}

/* ---------- Practice ---------- */

// Start of today (UTC): the daily limit resets at midnight UTC
function startOfToday() {
  const now = new Date()
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
}

// Practice reviews used today. Failed ones do not count (the AI did not deliver).
export async function practiceReviewsLeft(userId) {
  const used = await AiReview.countDocuments({
    kind: 'practice',
    user: userId,
    status: { $ne: 'failed' },
    updatedAt: { $gte: startOfToday() },
  })
  return Math.max(0, PRACTICE_DAILY_LIMIT - used)
}

async function loadOwnPracticeSubmission(req) {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, 'Submission not found')
  const submission = await PracticeSubmission.findOne({ _id: id, user: req.user._id })
  if (!submission) throw new AppError(404, 'Submission not found')
  return submission
}

// GET /api/practice/submissions/:id/review  -> { review | null, left }
export async function getPracticeReview(req, res) {
  const submission = await loadOwnPracticeSubmission(req)
  const review = await AiReview.findOne({ kind: 'practice', practiceSubmission: submission._id })
  res.json({ review: review ? toClient(review) : null, left: await practiceReviewsLeft(req.user._id) })
}

// POST /api/practice/submissions/:id/review  ("Get AI Review", or "Try again" after a failure)
// Each submission is reviewed once: asking again returns the same review.
export async function requestPracticeReview(req, res) {
  const submission = await loadOwnPracticeSubmission(req)
  if (!REVIEWABLE_PRACTICE_VERDICTS.includes(submission.verdict)) {
    throw new AppError(400, 'AI reviews are for Accepted or Wrong Answer submissions')
  }

  const existing = await AiReview.findOne({ kind: 'practice', practiceSubmission: submission._id })
  if (existing && existing.status !== 'failed') {
    return res.json({ review: toClient(existing), left: await practiceReviewsLeft(req.user._id) })
  }

  if ((await practiceReviewsLeft(req.user._id)) <= 0) {
    throw new AppError(429, `You have used your ${PRACTICE_DAILY_LIMIT} AI reviews for today. More tomorrow!`)
  }
  if (!geminiQuotaLeft()) {
    throw new AppError(503, 'The AI is not available right now (daily quota used up). Please try again later.')
  }

  let review
  if (existing) {
    review = (await retryReview(existing)) ?? existing
  } else {
    try {
      review = await queuePracticeReview({ userId: req.user._id, submission, problemId: submission.problem.toString() })
    } catch (err) {
      if (err.code !== 11000) throw err
      // Two clicks at once: the other request created it
      review = await AiReview.findOne({ kind: 'practice', practiceSubmission: submission._id })
    }
  }
  res.status(202).json({ review: toClient(review), left: await practiceReviewsLeft(req.user._id) })
}
