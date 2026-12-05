import mongoose from 'mongoose'
import Battle from '../models/Battle.js'
import Problem from '../models/Problem.js'
import Room from '../models/Room.js'
import Submission from '../models/Submission.js'
import { rankPlayers } from '../services/battle/scoring.js'
import { buildClassAnalytics } from '../services/analytics/classAnalytics.js'

/*
  M11 Teacher dashboard: the logged-in host's own battles ("My Rooms") and class analytics.
  Only battles this user hosted are ever loaded, and players' code (draft) never is.
*/

const PAGE_SIZE = 10

/*
  Topic and difficulty for each battle. The problem has them (hand-written and AI problems);
  the room settings are the fallback. Battles from before M4 use the built-in sample, whose
  problem.id is its slug rather than a database id.
  Returns Map(battleId -> { topic, difficulty }).
*/
async function battleTopics(battles) {
  const problemIds = [...new Set(battles.map((b) => b.problem.id).filter(Boolean))]
  const [problems, rooms] = await Promise.all([
    Problem.find({
      $or: [
        { _id: { $in: problemIds.filter((id) => mongoose.isValidObjectId(id)) } },
        { slug: { $in: problemIds } },
      ],
    }).select('slug topic difficulty'),
    Room.find({ _id: { $in: battles.map((b) => b.room) } }).select('settings.topic settings.difficulty'),
  ])
  const problemById = new Map()
  for (const p of problems) {
    problemById.set(p._id.toString(), p)
    if (p.slug) problemById.set(p.slug, p)
  }
  const roomById = new Map(rooms.map((r) => [r._id.toString(), r]))

  return new Map(
    battles.map((b) => {
      const problem = problemById.get(b.problem.id)
      const settings = roomById.get(b.room.toString())?.settings
      return [
        b._id.toString(),
        {
          topic: problem?.topic ?? settings?.topic ?? 'Any',
          difficulty: problem?.difficulty ?? settings?.difficulty ?? 'medium',
        },
      ]
    })
  )
}

// The winner(s): rank 1 with at least one test passed. Several when #1 is shared. Live battles: none yet.
function winnersOf(battle) {
  if (battle.status !== 'ended') return []
  const ranked = rankPlayers(battle.participants.map((p) => p.toObject()))
  return ranked.filter((p) => p.rank === 1 && p.bestPassed > 0).map((p) => ({ id: p.user.toString(), name: p.name }))
}

// GET /api/battles/hosted?page=1  (hosts)
// Every battle the user hosted, newest first: date, problem, players and winner.
export async function getHostedBattles(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const filter = { host: req.user._id }
  const [total, battles] = await Promise.all([
    Battle.countDocuments(filter),
    Battle.find(filter)
      .select('-participants.draft')
      .sort({ startedAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE),
  ])
  const topics = await battleTopics(battles)

  res.json({
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    total,
    battles: battles.map((b) => ({
      code: b.code,
      status: b.status,
      startedAt: b.startedAt,
      endedAt: b.endedAt,
      endReason: b.endReason,
      problem: { title: b.problem.title, ...topics.get(b._id.toString()) },
      players: b.participants.length,
      solved: b.participants.filter((p) => p.bestVerdict === 'accepted').length,
      winners: winnersOf(b),
    })),
  })
}

// GET /api/battles/analytics  (hosts)
// Class analytics over every ended battle this user hosted (see services/analytics/classAnalytics.js)
export async function getClassAnalytics(req, res) {
  const battles = await Battle.find({ host: req.user._id, status: 'ended' }).select('-participants.draft')
  const [topics, submissions] = await Promise.all([
    battleTopics(battles),
    Submission.find({ battle: { $in: battles.map((b) => b._id) } }).select('battle user verdict'),
  ])

  const analytics = buildClassAnalytics({
    battles: battles.map((b) => ({
      id: b._id.toString(),
      code: b.code,
      startedAt: b.startedAt,
      problemTitle: b.problem.title,
      totalTests: b.totalTests,
      ...topics.get(b._id.toString()),
      participants: b.participants.map((p) => ({
        userId: p.user.toString(),
        name: p.name,
        bestPassed: p.bestPassed,
        bestVerdict: p.bestVerdict,
      })),
    })),
    submissions: submissions.map((s) => ({ battleId: s.battle.toString(), userId: s.user.toString(), verdict: s.verdict })),
  })
  res.json(analytics)
}
