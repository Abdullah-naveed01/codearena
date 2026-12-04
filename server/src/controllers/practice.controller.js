import mongoose from 'mongoose'
import Problem from '../models/Problem.js'
import Room from '../models/Room.js'
import PracticeSubmission from '../models/PracticeSubmission.js'
import AppError from '../utils/AppError.js'
import { getProblemById, toPublicProblem } from '../problems/index.js'
import { judgeSubmission, runExamples } from '../services/judge/judge.js'
import { oneAtATime, readCode } from '../utils/codeRequest.js'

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

// The problem for :id, if it may be practised (404 otherwise, so a blocked problem looks like a missing one)
async function loadPracticeProblem(rawId) {
  if (!mongoose.isValidObjectId(rawId)) throw new AppError(404, 'Problem not found')
  if ((await blockedProblemIds()).has(rawId)) {
    throw new AppError(404, 'This problem is being used in a battle right now. Try again after the battle.')
  }
  if (!(await Problem.exists({ _id: rawId }))) throw new AppError(404, 'Problem not found')
  return getProblemById(rawId) // includes hidden tests: server only
}

// GET /api/practice/problems
// Every problem that can be practised, newest first, with "solved" for this user.
// Filtering and search happen in the browser (the list is small).
export async function listProblems(req, res) {
  const [problems, blocked, solved] = await Promise.all([
    Problem.find().select('title difficulty topic source createdAt').sort({ createdAt: -1 }).lean(),
    blockedProblemIds(),
    solvedProblemIds(req.user._id),
  ])
  res.json({
    problems: problems
      .filter((p) => !blocked.has(p._id.toString()))
      .map((p) => ({
        id: p._id.toString(),
        title: p.title,
        difficulty: p.difficulty,
        topic: p.topic,
        source: p.source, // 'ai' or 'builtin'
        solved: solved.has(p._id.toString()),
      })),
  })
}

// GET /api/practice/problems/:id
// The problem (public fields only), whether this user solved it, and their recent practice submits
export async function getPracticeProblem(req, res) {
  const problem = await loadPracticeProblem(req.params.id)
  const submissions = await PracticeSubmission.find({ user: req.user._id, problem: problem.id })
    .select('language verdict passed total submittedAt')
    .sort({ submittedAt: -1 })
    .limit(RECENT_SUBMISSIONS)
    .lean()

  res.json({
    problem: toPublicProblem(problem),
    solved: await PracticeSubmission.exists({ user: req.user._id, problem: problem.id, verdict: 'accepted' }).then(Boolean),
    submissions: submissions.map((s) => ({
      id: s._id.toString(),
      language: s.language,
      verdict: s.verdict,
      passed: s.passed,
      total: s.total,
      submittedAt: s.submittedAt,
    })),
  })
}

// POST /api/practice/problems/:id/run  { language, code }
// Runs the code on the visible examples (same as in a battle)
export async function runPractice(req, res) {
  const problem = await loadPracticeProblem(req.params.id)
  const { language, code } = readCode(req.body, LANGUAGES)
  const result = await oneAtATime(req.user._id, () => runExamples(problem, language, code))
  res.json({ result })
}

// POST /api/practice/problems/:id/submit  { language, code }
// Judges the code on every test (examples + hidden) and saves a practice submission.
// No attempt limit and no rating change.
export async function submitPractice(req, res) {
  const problem = await loadPracticeProblem(req.params.id)
  const { language, code } = readCode(req.body, LANGUAGES)
  const result = await oneAtATime(req.user._id, () => judgeSubmission(problem, language, code))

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
    submission: {
      id: saved._id.toString(),
      language,
      verdict: saved.verdict,
      passed: saved.passed,
      total: saved.total,
      submittedAt: saved.submittedAt,
    },
  })
}
