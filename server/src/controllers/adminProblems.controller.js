import mongoose from 'mongoose'
import AiReview from '../models/AiReview.js'
import Battle from '../models/Battle.js'
import PracticeSubmission from '../models/PracticeSubmission.js'
import Problem from '../models/Problem.js'
import Room, { DIFFICULTIES } from '../models/Room.js'
import User from '../models/User.js'
import AppError from '../utils/AppError.js'
import { forgetProblem, toPublicProblem } from '../problems/index.js'
import { ADMIN_PAGE_SIZE, pageFrom, searchRegex } from './admin.controller.js'

/*
  Admin panel (M12): the problem bank. List, view, delete, and "featured" for Practice.
  Hidden tests and reference solutions are never sent, not even to admins: only how many hidden tests there are.
*/

function problemId(raw) {
  if (!mongoose.isValidObjectId(raw)) throw new AppError(404, 'Problem not found')
  return new mongoose.Types.ObjectId(String(raw))
}

// GET /api/admin/problems?search=&difficulty=&source=ai|builtin&featured=1&page=
// Search matches the title or topic. 20 per page: featured first, then newest.
export async function listProblems(req, res) {
  const filter = {}
  const search = searchRegex(req.query.search)
  if (search) filter.$or = [{ title: search }, { topic: search }]
  if (DIFFICULTIES.includes(req.query.difficulty)) filter.difficulty = req.query.difficulty
  if (['ai', 'builtin'].includes(req.query.source)) filter.source = req.query.source
  if (req.query.featured === '1') filter.featured = true

  const page = pageFrom(req.query)
  const [total, problems] = await Promise.all([
    Problem.countDocuments(filter),
    Problem.find(filter)
      .select('title difficulty topic source featured inPool timesUsed createdAt')
      .sort({ featured: -1, createdAt: -1 })
      .skip((page - 1) * ADMIN_PAGE_SIZE)
      .limit(ADMIN_PAGE_SIZE)
      .lean(),
  ])
  res.json({
    problems: problems.map((p) => ({
      id: p._id.toString(),
      title: p.title,
      difficulty: p.difficulty,
      topic: p.topic,
      source: p.source,
      featured: Boolean(p.featured),
      inPool: Boolean(p.inPool),
      timesUsed: p.timesUsed ?? 0,
      createdAt: p.createdAt,
    })),
    page,
    pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    total,
  })
}

// GET /api/admin/problems/:id
// The public statement (same as players see) plus admin details: source, usage, number of hidden tests.
export async function getProblem(req, res) {
  const id = problemId(req.params.id)
  const [doc] = await Problem.aggregate([
    { $match: { _id: id } },
    { $addFields: { hiddenTestCount: { $size: { $ifNull: ['$hiddenTests', []] } } } },
    { $project: { hiddenTests: 0, referenceSolution: 0 } },
  ])
  if (!doc) throw new AppError(404, 'Problem not found')

  const [creator, battles, practiceSolvers, practiceSubmissions] = await Promise.all([
    doc.createdBy ? User.findById(doc.createdBy).select('name') : null,
    Battle.countDocuments({ 'problem.id': doc._id.toString() }),
    PracticeSubmission.distinct('user', { problem: id, verdict: 'accepted' }),
    PracticeSubmission.countDocuments({ problem: id }),
  ])

  res.json({
    problem: toPublicProblem({ ...doc, id: doc._id.toString() }),
    details: {
      source: doc.source,
      slug: doc.slug ?? null,
      aiModel: doc.aiModel ?? null,
      createdBy: creator?.name ?? null,
      createdAt: doc.createdAt,
      featured: Boolean(doc.featured),
      inPool: Boolean(doc.inPool),
      hiddenTestCount: doc.hiddenTestCount,
      battles,
      practiceSolvers: practiceSolvers.length,
      practiceSubmissions,
    },
  })
}

// PATCH /api/admin/problems/:id  { featured: true | false }
export async function updateProblem(req, res) {
  const id = problemId(req.params.id)
  const featured = req.body?.featured
  if (typeof featured !== 'boolean') throw new AppError(400, 'featured must be true or false')

  const problem = await Problem.findById(id).select('inPool')
  if (!problem) throw new AppError(404, 'Problem not found')
  // Pool problems are secret until a battle uses them, so they cannot be shown in Practice
  if (featured && problem.inPool) {
    throw new AppError(400, 'This problem is in the AI ready pool (not used yet), so it cannot be featured')
  }
  await Problem.updateOne({ _id: id }, { featured })
  res.json({ id: id.toString(), featured })
}

// DELETE /api/admin/problems/:id
// Refused while a room uses it (running battle, or a waiting room's preview). Ended battles keep their
// results: they store the problem title themselves. Practice submissions of the problem are deleted.
export async function deleteProblem(req, res) {
  const id = problemId(req.params.id)
  const inUse = await Room.exists({
    $or: [
      { status: 'live', problem: id },
      { status: 'waiting', $or: [{ problem: id }, { previewProblem: id }] },
    ],
  })
  if (inUse) throw new AppError(409, 'A room is using this problem right now. Try again after its battle.')

  const deleted = await Problem.deleteOne({ _id: id })
  if (!deleted.deletedCount) throw new AppError(404, 'Problem not found')
  const practice = await PracticeSubmission.deleteMany({ problem: id })
  await AiReview.deleteMany({ kind: 'practice', problemId: id.toString() }) // M9: their AI reviews go too
  forgetProblem(id)
  res.json({ message: 'Problem deleted', practiceSubmissionsDeleted: practice.deletedCount })
}
