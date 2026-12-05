import AiReview from '../../models/AiReview.js'
import Battle from '../../models/Battle.js'
import PracticeSubmission from '../../models/PracticeSubmission.js'
import Submission from '../../models/Submission.js'
import { getProblemById } from '../../problems/index.js'
import { userChannel } from '../../sockets/lobby.js'
import { holdRefill } from '../problems/problemPool.js'
import { geminiQuotaLeft, isGeminiConfigured } from './gemini.js'
import { reviewCode } from './codeReviewer.js'
import { gatherReviewEvidence } from './reviewEvidence.js'

/*
  AI Code Review queue (M9).
  - When a battle ends, queueBattleReviews() makes one "pending" review per player who submitted
    (their best submission) and puts them in the queue. The results page does not wait for it.
  - The queue writes ONE review at a time, with at least MIN_GAP_MS between Gemini requests, so a big
    class does not hit Gemini's per-minute limit. Exactly one Gemini request per review: a failed review
    is not retried by itself (the player can press "Try again").
  - Reviews come before the problem pool: while reviews are waiting, the pool does not refill (holdRefill).
  - When a review is done (or failed), review:update { review } is sent over Socket.io to the player
    (user:<id>) and, for battle reviews, to the host / admins looking at the results (reviews:<CODE>).
  - After a restart, reviews still "pending" are queued again.
*/

const MIN_GAP_MS = 4000 // between two Gemini requests from this queue (free keys allow ~10-15 a minute)
const RESUME_WINDOW_MS = 24 * 60 * 60 * 1000 // after a restart: battles that ended in the last 24 h
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const log = (message) => console.log(`[review] ${message}`)

// Host and admins looking at a battle's results join this channel (sockets/review.js)
export const reviewChannel = (code) => `reviews:${code}`

let io = null
export function initReviewQueue(socketServer) {
  io = socketServer
}

const queue = [] // review ids, oldest first
const queued = new Set()
let running = false
let lastRequestAt = 0

function enqueue(reviewId) {
  const id = reviewId.toString()
  if (queued.has(id)) return
  queued.add(id)
  queue.push(id)
  if (!running) {
    running = true
    // The pool waits until every queued review is written (reviews have priority)
    holdRefill(drain())
  }
}

async function drain() {
  try {
    while (queue.length) {
      const id = queue.shift()
      try {
        await processReview(id)
      } catch (err) {
        console.error(`[review] ${id} crashed:`, err)
      } finally {
        queued.delete(id)
      }
    }
  } finally {
    running = false
  }
}

function emitReview(review) {
  if (!io) return
  const payload = { review: review.toPublic() }
  let target = io.to(userChannel(review.user.toString()))
  if (review.kind === 'battle') target = target.to(reviewChannel(review.code))
  target.emit('review:update', payload)
}

// The code that is reviewed
async function loadSource(review) {
  if (review.kind === 'battle') return Submission.findById(review.submission).select('code').lean()
  return PracticeSubmission.findById(review.practiceSubmission).select('code').lean()
}

async function fail(review, reason) {
  review.status = 'failed'
  review.failReason = reason.slice(0, 300)
  await review.save()
  log(`${review.kind} review ${review._id} failed: ${reason}`)
  emitReview(review)
}

/*
  Writes (or rewrites) one review and saves it as ready. Throws an Error with the reason when it
  cannot. Used by the queue below and by `npm run review:regenerate`.
  1. Load the code and the problem (with its hidden tests: server only).
  2. Gather private evidence (reviewEvidence.js): the reference solution, the player's outputs on the
     examples and, for a Wrong Answer, the smallest failing hidden test. Re-runs the code on the judge.
  3. One Gemini request (codeReviewer.js). beforeRequest() runs just before it (the queue's gap).
  Returns the reviewCode() result (review, model, seconds, quick, selfCheck).
*/
export async function writeReview(review, { beforeRequest } = {}) {
  if (!isGeminiConfigured()) throw new Error('GEMINI_API_KEY is not set')
  if (!geminiQuotaLeft()) throw new Error("every Gemini model has used up today's free quota")
  const source = await loadSource(review)
  if (!source) throw new Error('the submission no longer exists')
  let problem
  try {
    problem = await getProblemById(review.problemId)
  } catch {
    throw new Error('the problem no longer exists')
  }

  const input = { problem, language: review.language, code: source.code, verdict: review.verdict, passed: review.passed, total: review.total }
  const evidence = await gatherReviewEvidence(input)

  await beforeRequest?.()
  review.tries += 1
  const result = await reviewCode({ ...input, evidence })
  review.status = 'ready'
  review.review = result.review
  review.model = result.model
  review.quick = result.quick
  review.failReason = null
  review.generatedAt = new Date()
  await review.save()
  return result
}

// Keep a gap between Gemini requests from the queue (Gemini's per-minute limit)
async function waitForGap() {
  const wait = lastRequestAt + MIN_GAP_MS - Date.now()
  if (wait > 0) await sleep(wait)
  lastRequestAt = Date.now()
}

async function processReview(id) {
  const review = await AiReview.findOne({ _id: id, status: 'pending' })
  if (!review) return // already done, or deleted

  try {
    const result = await writeReview(review, { beforeRequest: waitForGap })
    const lite = result.quick ? ', quick review' : ''
    log(`${review.kind} review ${review._id} written by ${result.model}${lite} in ${result.seconds.toFixed(1)} s (${queue.length} waiting)`)
    emitReview(review)
  } catch (err) {
    await fail(review, err.message ?? String(err))
  }
}

// A player's best submission: most tests passed, the earliest among equals (as in the ranking)
function bestSubmission(battleId, userId) {
  return Submission.findOne({ battle: battleId, user: userId }).sort({ passed: -1, submittedAt: 1 }).lean()
}

/*
  Called when a battle ends (and for recent battles after a restart). Safe to call twice: each player's
  review is created only once ($setOnInsert on the unique battle + user index). Players with no
  submission get no review.
*/
export async function queueBattleReviews(battleId) {
  const battle = await Battle.findOne({ _id: battleId, status: 'ended' }).select('code problem participants.user')
  if (!battle) return 0
  let created = 0
  for (const participant of battle.participants) {
    const submission = await bestSubmission(battle._id, participant.user)
    if (!submission) continue // no submission: no review
    const result = await AiReview.updateOne(
      { kind: 'battle', battle: battle._id, user: participant.user },
      {
        $setOnInsert: {
          kind: 'battle',
          battle: battle._id,
          user: participant.user,
          code: battle.code,
          submission: submission._id,
          problemId: battle.problem.id,
          language: submission.language,
          verdict: submission.verdict,
          passed: submission.passed,
          total: submission.total,
          status: 'pending',
        },
      },
      { upsert: true }
    )
    if (result.upsertedId) {
      created += 1
      enqueue(result.upsertedId)
    }
  }
  if (created) log(`battle ${battle.code}: ${created} review(s) queued`)
  return created
}

// Practice (M9): one review for one practice submission, made on request
export async function queuePracticeReview({ userId, submission, problemId }) {
  const review = await AiReview.create({
    kind: 'practice',
    user: userId,
    practiceSubmission: submission._id,
    problemId,
    language: submission.language,
    verdict: submission.verdict,
    passed: submission.passed,
    total: submission.total,
  })
  enqueue(review._id)
  return review
}

// "Try again" after a failed review: the same review goes back in the queue (still only one at a time)
export async function retryReview(review) {
  const updated = await AiReview.findOneAndUpdate(
    { _id: review._id, status: 'failed' },
    { status: 'pending', failReason: null },
    { returnDocument: 'after' }
  )
  if (updated) enqueue(updated._id)
  return updated
}

// Where a pending review is in the queue (1 = next), or null
export function queuePosition(reviewId) {
  const index = queue.indexOf(reviewId.toString())
  return index === -1 ? null : index + 1
}

// After a server restart: queue every pending review again, and make the reviews of recent battles
// that ended while the server was stopping
export async function resumeReviews() {
  const since = new Date(Date.now() - RESUME_WINDOW_MS)
  const pending = await AiReview.find({ status: 'pending', createdAt: { $gte: since } }).sort({ createdAt: 1 }).select('_id')
  pending.forEach((r) => enqueue(r._id))
  const battles = await Battle.find({ status: 'ended', endedAt: { $gte: since } }).select('_id')
  let created = 0
  for (const b of battles) created += await queueBattleReviews(b._id)
  if (pending.length || created) log(`after restart: ${pending.length} pending + ${created} missed review(s) queued`)
}
