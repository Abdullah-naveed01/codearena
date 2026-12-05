import mongoose from 'mongoose'
import Problem from '../../models/Problem.js'
import Battle from '../../models/Battle.js'
import PracticeSubmission from '../../models/PracticeSubmission.js'
import { ensureSampleProblem } from '../../problems/index.js'

/*
  The saved problem bank: every problem in the database that is not waiting in the ready pool
  (the 30 hand-written seed problems plus every AI problem already used or shown).
  Picking from it takes a few milliseconds, so "Instant - from problem bank" rooms never wait.
*/

// A problem a player met this recently (in a battle or in practice) is not given to them again
export const SEEN_WINDOW_DAYS = 30

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Topics are free text: "dynamic programming" matches "Dynamic Programming"
export const sameTopic = (topic) => ({ $regex: `^${escapeRegex(topic.trim())}$`, $options: 'i' })

/*
  Ids (strings) of the problems any of these players met in the last SEEN_WINDOW_DAYS days:
  in a battle (battle.problem.id) or in practice (a practice submit).
*/
export async function problemsSeenBy(playerIds) {
  if (playerIds.length === 0) return new Set()
  const since = new Date(Date.now() - SEEN_WINDOW_DAYS * 24 * 60 * 60 * 1000)
  const [battles, practised] = await Promise.all([
    Battle.find({ 'participants.user': { $in: playerIds }, startedAt: { $gte: since } }).select('problem.id').lean(),
    PracticeSubmission.distinct('problem', { user: { $in: playerIds }, submittedAt: { $gte: since } }),
  ])
  return new Set([...battles.map((b) => b.problem?.id).filter(Boolean), ...practised.map(String)])
}

/*
  A random saved problem for a room. In order of preference:
    1. same difficulty and topic, not in `avoid`
    2. same difficulty (any topic), not in `avoid`
    3. same difficulty, even if in `avoid` (better a problem someone has seen than no problem)
    4. the built-in sample problem
  avoid: problem ids to skip (problems the room's players have seen, the problem shown before).
  Returns { _id, title, topic, matched } where matched says how good the match is.
*/
export async function pickBankProblem({ topic = 'Any', difficulty, avoid = [] }) {
  const avoidIds = [...avoid].filter((id) => mongoose.isValidObjectId(id)).map((id) => new mongoose.Types.ObjectId(String(id)))
  const base = { inPool: { $ne: true }, difficulty }
  const fresh = { ...base, _id: { $nin: avoidIds } }
  const tries = [
    ...(topic && topic !== 'Any' ? [{ filter: { ...fresh, topic: sameTopic(topic) }, matched: 'topic' }] : []),
    { filter: fresh, matched: 'difficulty' },
    { filter: base, matched: 'seen' },
  ]
  for (const { filter, matched } of tries) {
    const [picked] = await Problem.aggregate([
      { $match: filter },
      { $sample: { size: 1 } },
      { $project: { _id: 1, title: 1, topic: 1 } },
    ])
    if (picked) return { ...picked, matched }
  }
  const sample = await ensureSampleProblem()
  return { _id: sample._id, title: sample.title, topic: sample.topic, matched: 'sample' }
}
