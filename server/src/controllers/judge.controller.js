import Room from '../models/Room.js'
import Battle from '../models/Battle.js'
import AppError from '../utils/AppError.js'
import { normalizeRoomCode } from '../utils/roomCode.js'
import { getProblemForRoom, toPublicProblem } from '../problems/index.js'
import { runExamples } from '../services/judge/judge.js'
import { GRACE_PERIOD_MS, isDone, judgeAndRecord } from '../services/battle/battleEngine.js'

const MAX_CODE_LENGTH = 64 * 1024 // characters

// Users with a run or submission in progress: one at a time per user
const busyUsers = new Set()

async function findRoom(rawCode) {
  const room = await Room.findOne({ code: normalizeRoomCode(rawCode) })
  if (!room) throw new AppError(404, 'No room found with this code')
  return room
}

// GET /api/rooms/:code/problem  (players and the host, once the battle has started)
export async function getProblem(req, res) {
  const room = await findRoom(req.params.code)
  if (!room.isHost(req.user._id) && !room.hasPlayer(req.user._id)) {
    throw new AppError(403, 'You are not in this room')
  }
  if (room.status === 'waiting') {
    throw new AppError(400, 'The problem is revealed when the battle starts')
  }
  res.json({ problem: toPublicProblem(await getProblemForRoom(room)) })
}

// Checks shared by Run and Submit. Returns the room and the validated { language, code }.
async function readSubmission(req) {
  const room = await findRoom(req.params.code)
  if (!room.hasPlayer(req.user._id)) {
    throw new AppError(403, 'Only players in this battle can run code')
  }
  if (room.status !== 'live') {
    throw new AppError(400, 'This battle is not running')
  }
  if (Date.now() > room.endsAt.getTime() + GRACE_PERIOD_MS) {
    throw new AppError(400, "Time's up: the battle is over")
  }

  const { language, code } = req.body ?? {}
  if (!room.settings.languages.includes(language)) {
    throw new AppError(400, 'This language is not allowed in this room')
  }
  if (typeof code !== 'string' || !code.trim()) {
    throw new AppError(400, 'Write some code first')
  }
  if (code.length > MAX_CODE_LENGTH) {
    throw new AppError(400, 'Your code is too long (max 64 KB)')
  }
  return { room, language, code }
}

// Run a judge job, allowing only one at a time per user
async function oneAtATime(userId, job) {
  const key = userId.toString()
  if (busyUsers.has(key)) {
    throw new AppError(429, 'Your previous run is still in progress')
  }
  busyUsers.add(key)
  try {
    return await job()
  } finally {
    busyUsers.delete(key)
  }
}

// The running battle of this room (with attempts info, without players' code)
async function findLiveBattle(room) {
  const battle = await Battle.findOne({ room: room._id, status: 'live' }).select('-participants.draft')
  if (!battle) throw new AppError(400, "Time's up: the battle is over")
  return battle
}

// POST /api/rooms/:code/run  { language, code }
// Runs the code on the visible examples and returns the output of each. Run is free (it does not
// use an attempt), but once a player has solved the problem or used every attempt they are done.
export async function runCode(req, res) {
  const { room, language, code } = await readSubmission(req)
  const battle = await findLiveBattle(room)
  const me = battle.findParticipant(req.user._id)
  if (me && isDone(me, battle.maxAttempts)) {
    throw new AppError(400, me.bestVerdict === 'accepted' ? 'You already solved this problem' : 'No attempts left')
  }
  const problem = await getProblemForRoom(room)
  const result = await oneAtATime(req.user._id, () => runExamples(problem, language, code))
  res.json({ result })
}

// POST /api/rooms/:code/submit  { language, code }
// Uses one of the player's attempts (refused when none are left or the problem is already solved),
// runs the code on every test (examples + hidden), returns a verdict, saves the submission
// and updates the live leaderboard.
export async function submitCode(req, res) {
  const { room, language, code } = await readSubmission(req)
  const battle = await findLiveBattle(room)
  const userId = req.user._id.toString()
  const result = await oneAtATime(userId, () => judgeAndRecord({ room, battle, userId, language, code }))
  res.json({ result })
}
