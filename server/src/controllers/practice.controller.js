import mongoose from 'mongoose'
import Problem from '../models/Problem.js'
import Room from '../models/Room.js'
import PracticeSubmission from '../models/PracticeSubmission.js'
import AppError from '../utils/AppError.js'
import { getProblemById, toPublicProblem } from '../problems/index.js'
import { judgeSubmission, runExamples } from '../services/judge/judge.js'
import { oneAtATime, progressFor, readCode } from '../utils/codeRequest.js'
import { PRACTICE_DAILY_LIMIT, practiceReviewsLeft } from './review.controller.js'

/*
  Practice Mode & Problem Bank (M10): solo practice on saved problems.
  No timer, no attempt limit, no rating change. Practice submits are saved in their own collection.
  Only toPublicProblem() output is sent: hidden tests and reference solutions stay on the server.
*/

const LANGUAGES = ['javascript', 'python', 'cpp']
const RECENT_SUBMISSIONS = 10
// A room left waiting longer than this is treated as abandoned (its preview problem is free again)
const ABANDONED_ROOM_MS = 24 * 60 * 60 * 1000

/*
  Problems that may not be practised right now: the problem of a running battle, and the problem a
  host is previewing for a room that is about to start. Otherwise a player could open the battle's
  problem here and submit as often as they like to find out which hidden tests fail.
*/
async function blockedProblemIds() {
  const rooms = await Room.find({
    $or: [{ status: 'live' }, { status: 'waiting', createdAt: { $gt: new Date(Date.now() - ABANDONED_ROOM_MS) } }],
  }).select('problem previewProblem')
  const ids = rooms.flatMap((r) => [r.problem, r.previewProblem]).filter(Boolean)
  return new Set(ids.map((id) => id.toString()))
}

// Ids of the problems this user has solved in practice
async function solvedProblemIds(userId) {
  const ids = await PracticeSubmission.distinct('problem', { user: userId, verdict: 'accepted' })
  return new Set(ids.map((id) => id.toString()))
}

// The problem for :id, if it may be practised.
// 404: no such problem. 409: it is in use in a battle right now (the arena shows a message for each).
async function loadPracticeProblem(rawId) {
  // Pool problems (not used by any room yet) stay secret until a battle uses them
  if (!mongoose.isValidObjectId(rawId) || !(await Problem.exists({ _id: rawId, inPool: { $ne: true } }))) {
    throw new AppError(404, 'Problem not found')
  }
  if ((await blockedProblemIds()).has(rawId)) {
    throw new AppError(409, 'This problem is in use in a battle right now. Try again after the battle.')
  }
  return getProblemById(rawId) // includes hidden tests: server only
}

// Every problem that can be practised, newest first, with "solved" for this user (no secret fields)
async function practiceList(userId) {
  const [problems, blocked, solved] = await Promise.all([
    // Problems an admin featured (M12) come first
    Problem.find({ inPool: { $ne: true } })
      .select('title difficulty topic source featured createdAt')
      .sort({ featured: -1, createdAt: -1 })
      .lean(),
    blockedProblemIds(),
    solvedProblemIds(userId),
  ])
  return problems
    .filter((p) => !blocked.has(p._id.toString()))
    .map((p) => ({
      id: p._id.toString(),
      title: p.title,
      difficulty: p.difficulty,
      topic: p.topic,
      source: p.source, // 'ai' or 'builtin'
      featured: Boolean(p.featured),
      solved: solved.has(p._id.toString()),
    }))
}

// GET /api/practice/problems
// Filtering and search happen in the browser (the list is small).
export async function listProblems(req, res) {
  res.json({ problems: await practiceList(req.user._id) })
}

// GET /api/practice/problems/:id/next
// The next problem to practise after this one: an unsolved problem of the same difficulty first,
// otherwise any unsolved problem. { next: { id, title, difficulty } | null } (null: all solved)
export async function nextUnsolved(req, res) {
  const list = await practiceList(req.user._id)
  const current = list.find((p) => p.id === req.params.id)
  const unsolved = list.filter((p) => !p.solved && p.id !== req.params.id)
  const next = unsolved.find((p) => p.difficulty === current?.difficulty) ?? unsolved[0] ?? null
  res.json({ next: next && { id: next.id, title: next.title, difficulty: next.difficulty } })
}

// A practice submission as sent to its owner (including their code, to load it back into the editor)
function toPublicSubmission(s) {
  return {
    id: s._id.toString(),
    language: s.language,
    code: s.code,
    verdict: s.verdict,
    passed: s.passed,
    total: s.total,
    submittedAt: s.submittedAt,
  }
}

// GET /api/practice/problems/:id
// The problem (public fields only), whether this user solved it, and their recent practice submits
export async function getPracticeProblem(req, res) {
  const problem = await loadPracticeProblem(req.params.id)
  const submissions = await PracticeSubmission.find({ user: req.user._id, problem: problem.id })
    .select('language code verdict passed total submittedAt')
    .sort({ submittedAt: -1 })
    .limit(RECENT_SUBMISSIONS)
    .lean()

  res.json({
    problem: toPublicProblem(problem),
    solved: await PracticeSubmission.exists({ user: req.user._id, problem: problem.id, verdict: 'accepted' }).then(Boolean),
    submissions: submissions.map(toPublicSubmission),
    aiReviewsLeft: await practiceReviewsLeft(req.user._id), // M9: "Get AI Review" left today
    aiReviewDailyLimit: PRACTICE_DAILY_LIMIT,
  })
}

// POST /api/practice/problems/:id/run  { language, code }
// Runs the code on the visible examples (same as in a battle)
export async function runPractice(req, res) {
  const problem = await loadPracticeProblem(req.params.id)
  const { language, code } = readCode(req.body, LANGUAGES)
  const result = await oneAtATime(req.user._id, () => runExamples(problem, language, code, { onProgress: progressFor(req) }))
  res.json({ result })
}

// POST /api/practice/problems/:id/submit  { language, code }
// Judges the code on every test (examples + hidden) and saves a practice submission.
// No attempt limit and no rating change.
// Admins (M12): judged, but never saved, so it counts nowhere (solved ticks, progress, stats, the bank).
export async function submitPractice(req, res) {
  const problem = await loadPracticeProblem(req.params.id)
  const { language, code } = readCode(req.body, LANGUAGES)
  const result = await oneAtATime(req.user._id, () => judgeSubmission(problem, language, code, { onProgress: progressFor(req) }))
  if (req.user.role === 'admin') {
    return res.json({ result, submission: null, counted: false })
  }

  const saved = await PracticeSubmission.create({
    user: req.user._id,
    problem: problem.id,
    language,
    code,
    verdict: result.verdict,
    passed: result.passed,
    total: result.total,
  })
  res.json({
    result,
    submission: toPublicSubmission(saved),
  })
}
