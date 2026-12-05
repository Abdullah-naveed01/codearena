import mongoose from 'mongoose'
import Room from '../models/Room.js'
import Battle from '../models/Battle.js'
import Problem from '../models/Problem.js'
import User from '../models/User.js'
import AppError from '../utils/AppError.js'
import { generateRoomCode, normalizeRoomCode, ROOM_CODE_REGEX } from '../utils/roomCode.js'
import { validateRoomSettings } from '../utils/validators.js'
import {
  emitLobbyUpdate,
  findRoomByCode,
  getOnlineIds,
  lobbyChannel,
  userChannel,
} from '../sockets/lobby.js'
import { generateProblem } from '../services/ai/problemGenerator.js'
import { getProblemById, toPublicProblem } from '../problems/index.js'
import {
  createBattle,
  emitBattleUpdate,
  endIfEveryoneDone,
  findBattle,
  readmitPlayer,
} from '../services/battle/battleEngine.js'

// Read and check the :code in the URL, then load the room (404 if missing)
async function loadRoom(rawCode) {
  const code = normalizeRoomCode(rawCode)
  if (!ROOM_CODE_REGEX.test(code)) {
    throw new AppError(400, 'Room codes are 6 letters or numbers', { code: 'Invalid room code' })
  }
  const room = await findRoomByCode(code)
  if (!room) {
    throw new AppError(404, 'No room found with this code', { code: 'Room not found' })
  }
  return room
}

async function sendRoom(req, res, room, status = 200) {
  const onlineIds = await getOnlineIds(req.app.get('io'), room.code)
  res.status(status).json({ room: room.toPublic(onlineIds) })
}

// POST /api/rooms (hosts only)
export async function createRoom(req, res) {
  const { errors, settings } = validateRoomSettings(req.body?.settings ?? req.body ?? {})
  if (Object.keys(errors).length) {
    throw new AppError(400, 'Please fix the highlighted settings', errors)
  }

  // A new code clashing with an old one is very unlikely, but retry just in case
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const room = await Room.create({ code: generateRoomCode(), host: req.user._id, settings })
      // Start writing the problem now, while players join (M4). Not awaited: the room is ready at once.
      startGeneration(room, req.user._id).catch((err) => console.error(`Problem generation for room ${room.code} failed:`, err))
      const populated = await findRoomByCode(room.code)
      return sendRoom(req, res, populated, 201)
    } catch (err) {
      if (err.code !== 11000) throw err
    }
  }
  throw new AppError(500, 'Could not create a room code, please try again')
}

// POST /api/rooms/join  { code }
export async function joinRoom(req, res) {
  const room = await loadRoom(req.body?.code)
  const userId = req.user._id

  // The host and existing players can always come back to their lobby
  if (room.isHost(userId) || room.hasPlayer(userId)) {
    return sendRoom(req, res, room)
  }
  if (room.kickedPlayers.some((id) => id.equals(userId))) {
    throw new AppError(403, 'You were removed from this room by the host')
  }
  if (room.status === 'live') {
    throw new AppError(400, 'This battle has already started')
  }
  if (room.status === 'ended') {
    throw new AppError(400, 'This room has been closed')
  }

  // One atomic update: only adds the player if there is still space,
  // so two people cannot both grab the last spot
  const updated = await Room.findOneAndUpdate(
    {
      _id: room._id,
      status: 'waiting',
      players: { $ne: userId },
      $expr: { $lt: [{ $size: '$players' }, '$settings.maxPlayers'] },
    },
    { $addToSet: { players: userId } }
  )
  if (!updated) {
    throw new AppError(409, 'This room is full')
  }

  await emitLobbyUpdate(req.app.get('io'), room.code)
  sendRoom(req, res, await findRoomByCode(room.code))
}

// GET /api/rooms/:code
export async function getRoom(req, res) {
  const room = await loadRoom(req.params.code)
  sendRoom(req, res, room)
}

// POST /api/rooms/:code/leave
// A player leaving is removed from the room. The host leaving closes the room.
export async function leaveRoom(req, res) {
  const room = await loadRoom(req.params.code)
  const io = req.app.get('io')
  const userId = req.user._id

  if (room.status === 'live') {
    throw new AppError(
      400,
      room.isHost(userId) ? 'End the battle first, from the host view' : 'You cannot leave while the battle is running'
    )
  }

  if (room.isHost(userId)) {
    if (room.status !== 'ended') {
      room.status = 'ended'
      await room.save()
    }
    io.to(lobbyChannel(room.code)).emit('lobby:closed', { code: room.code })
    io.in(lobbyChannel(room.code)).socketsLeave(lobbyChannel(room.code))
    return res.json({ message: 'Room closed' })
  }

  if (!room.hasPlayer(userId)) {
    throw new AppError(400, 'You are not in this room')
  }

  await Room.updateOne({ _id: room._id }, { $pull: { players: userId } })
  io.in(userChannel(userId.toString())).socketsLeave(lobbyChannel(room.code))
  await emitLobbyUpdate(io, room.code)
  res.json({ message: 'You left the room' })
}

// POST /api/rooms/:code/kick  { userId }  (only this room's host)
export async function kickPlayer(req, res) {
  const room = await loadRoom(req.params.code)
  const io = req.app.get('io')

  if (!room.isHost(req.user._id)) {
    throw new AppError(403, 'Only the host can remove players')
  }

  const playerId = req.body?.userId
  if (!mongoose.isValidObjectId(playerId) || !room.hasPlayer(playerId)) {
    throw new AppError(404, 'That player is not in this room')
  }
  if (room.status === 'ended') {
    throw new AppError(400, 'This battle is over')
  }
  // During a battle the player also leaves the leaderboard (and gets no rating change)
  if (room.status === 'live') {
    const removed = await Battle.updateOne(
      { room: room._id, status: 'live' },
      { $pull: { participants: { user: playerId } } }
    )
    if (!removed.matchedCount) {
      throw new AppError(400, 'The battle is ending: players can no longer be removed')
    }
  }

  await Room.updateOne(
    { _id: room._id },
    { $pull: { players: playerId }, $addToSet: { kickedPlayers: playerId } }
  )

  // Tell the kicked player, and stop sending them this lobby's updates
  io.to(userChannel(playerId)).emit('lobby:kicked', { code: room.code })
  io.in(userChannel(playerId)).socketsLeave(lobbyChannel(room.code))
  await emitLobbyUpdate(io, room.code)
  if (room.status === 'live') {
    await emitBattleUpdate(room.code)
    await endIfEveryoneDone(room.code) // the players left may all be finished
  }

  res.json({ message: 'Player removed' })
}

// GET /api/rooms/:code/kicked  (only this room's host, M11)
// The players the host removed. Only the host sees this list, so it is not part of the lobby updates.
export async function getKickedPlayers(req, res) {
  const room = await loadRoom(req.params.code)
  if (!room.isHost(req.user._id)) {
    throw new AppError(403, 'Only the host can see removed players')
  }
  const users = await User.find({ _id: { $in: room.kickedPlayers } }).select('name rating')
  res.json({ players: users.map((u) => ({ id: u._id.toString(), name: u.name, rating: u.rating })) })
}

/*
  POST /api/rooms/:code/unkick  { userId }  (only this room's host, M11: "Allow back")
  - Waiting room: the player may join again with the room code.
  - Running battle: the player goes straight back into the battle, with the attempts they had
    already used and their best result (see readmitPlayer), and can open the arena again.
*/
export async function unkickPlayer(req, res) {
  const room = await loadRoom(req.params.code)
  const io = req.app.get('io')
  if (!room.isHost(req.user._id)) {
    throw new AppError(403, 'Only the host can let players back in')
  }
  const playerId = req.body?.userId
  if (!mongoose.isValidObjectId(playerId) || !room.kickedPlayers.some((id) => id.equals(playerId))) {
    throw new AppError(404, 'That player was not removed from this room')
  }
  if (room.status === 'ended') {
    throw new AppError(400, 'This room is closed')
  }

  if (room.status === 'live') {
    const battle = await findBattle({ room: room._id })
    const user = await User.findById(playerId).select('name')
    if (!battle || !user || !(await readmitPlayer(battle, user))) {
      throw new AppError(400, 'The battle is ending: players can no longer be let back in')
    }
    await Room.updateOne({ _id: room._id }, { $pull: { kickedPlayers: playerId }, $addToSet: { players: playerId } })
  } else {
    await Room.updateOne({ _id: room._id }, { $pull: { kickedPlayers: playerId } })
  }

  // Tell the player (their dashboard shows a link back to the room)
  io.to(userChannel(playerId)).emit('room:allowed_back', { code: room.code, live: room.status === 'live' })
  await emitLobbyUpdate(io, room.code)
  if (room.status === 'live') await emitBattleUpdate(room.code)

  res.json({ message: room.status === 'live' ? 'The player is back in the battle' : 'The player can join again' })
}

/*
  Problem generation (M4). It starts in the background as soon as a room is created, so the problem
  is usually ready by the time the host clicks Start Battle. The result is saved in the room
  (previewProblem + previewNotice).
  generations: the generation running right now for each room code. A running generation always
  ends with a problem the host has not seen yet, so a preview request simply waits for it.
*/
const generations = new Map()

function startGeneration(room, createdBy) {
  if (!generations.has(room.code)) {
    const job = (async () => {
      const { problemId, generated, failReason } = await generateProblem({
        topic: room.settings.topic,
        difficulty: room.settings.difficulty,
        createdBy,
      })
      const notice = generated
        ? null
        : `The AI could not make a valid problem${failReason ? ` (${failReason})` : ''}, so a saved problem was picked instead.`
      // Only while the room is still waiting: a late result must not change a battle that has started
      await Room.updateOne({ _id: room._id, status: 'waiting' }, { previewProblem: problemId, previewNotice: notice })
      return { problemId, notice }
    })().finally(() => generations.delete(room.code))
    generations.set(room.code, job)
  }
  return generations.get(room.code)
}

// POST /api/rooms/:code/problem/preview  { regenerate? }  (only this room's host, before the battle)
// Returns the room's problem for the host to look at: the one generated in the background
// (waiting for it if it is not ready yet), or a new one when regenerate is true.
// If the AI fails, a saved problem is picked and the notice says why.
export async function previewProblem(req, res) {
  const room = await loadRoom(req.params.code)

  if (!room.isHost(req.user._id)) {
    throw new AppError(403, 'Only the host can choose the problem')
  }
  if (room.status !== 'waiting') {
    throw new AppError(400, 'This battle has already started or the room is closed')
  }

  let preview
  if (generations.has(room.code)) {
    preview = await generations.get(room.code) // still being generated: wait for it
  } else if (room.previewProblem && !req.body?.regenerate) {
    preview = { problemId: room.previewProblem, notice: room.previewNotice } // ready
  } else {
    preview = await startGeneration(room, req.user._id) // Regenerate (or nothing was generated yet)
  }

  const problem = await getProblemById(preview.problemId)
  res.json({
    problem: toPublicProblem(problem),
    hiddenTestCount: problem.hiddenTests.length, // only the number: the tests stay on the server
    generated: !preview.notice, // false: the AI failed and a saved problem was picked
    notice: preview.notice,
  })
}

// POST /api/rooms/:code/start  { problemId }  (only this room's host)
// Starts the battle with the problem from the preview: marks the room as live, fixes the end time,
// and tells the lobby to move to the arena.
export async function startBattle(req, res) {
  const room = await loadRoom(req.params.code)
  const io = req.app.get('io')

  if (!room.isHost(req.user._id)) {
    throw new AppError(403, 'Only the host can start the battle')
  }
  if (room.status !== 'waiting') {
    throw new AppError(400, 'This battle has already started or the room is closed')
  }
  if (room.players.length === 0) {
    throw new AppError(400, 'Wait for at least one player to join')
  }
  // Must be the problem the host is looking at (not an old preview, nor any problem id)
  const problemId = req.body?.problemId
  if (!room.previewProblem || room.previewProblem.toString() !== problemId) {
    throw new AppError(400, 'Generate a problem and choose it before starting the battle')
  }

  const startedAt = new Date()
  const endsAt = new Date(startedAt.getTime() + room.settings.timeLimit * 60 * 1000)

  // Only updates a room that is still waiting with the same preview, so a double click
  // (or a Regenerate finishing at the same moment) cannot start it twice or with another problem
  const updated = await Room.findOneAndUpdate(
    { _id: room._id, status: 'waiting', previewProblem: room.previewProblem },
    { status: 'live', startedAt, endsAt, problem: room.previewProblem }
  )
  if (!updated) {
    throw new AppError(409, 'The battle has already started, or the problem changed: please try again')
  }

  // The battle record: players, timer and (later) results. It also starts the server-side timer.
  try {
    await createBattle(await findRoomByCode(room.code))
  } catch (err) {
    await Room.updateOne({ _id: room._id }, { status: 'waiting', startedAt: null, endsAt: null, problem: null })
    throw err
  }
  await Problem.updateOne({ _id: room.previewProblem }, { $inc: { timesUsed: 1 } })

  io.to(lobbyChannel(room.code)).emit('battle:started', { code: room.code })
  await emitLobbyUpdate(io, room.code)
  sendRoom(req, res, await findRoomByCode(room.code))
}
