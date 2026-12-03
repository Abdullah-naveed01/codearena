import mongoose from 'mongoose'
import Room from '../models/Room.js'
import Battle from '../models/Battle.js'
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
import { createBattle, emitBattleUpdate, endIfEveryoneDone } from '../services/battle/battleEngine.js'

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

// POST /api/rooms/:code/start  (only this room's host)
// Marks the room as live, fixes the end time, and tells the lobby to move to the arena.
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

  const startedAt = new Date()
  const endsAt = new Date(startedAt.getTime() + room.settings.timeLimit * 60 * 1000)

  // Only updates a room that is still waiting, so a double click cannot start it twice
  const updated = await Room.findOneAndUpdate(
    { _id: room._id, status: 'waiting' },
    { status: 'live', startedAt, endsAt }
  )
  if (!updated) {
    throw new AppError(409, 'This battle has already started')
  }

  // The battle record: players, timer and (later) results. It also starts the server-side timer.
  try {
    await createBattle(await findRoomByCode(room.code))
  } catch (err) {
    await Room.updateOne({ _id: room._id }, { status: 'waiting', startedAt: null, endsAt: null })
    throw err
  }

  io.to(lobbyChannel(room.code)).emit('battle:started', { code: room.code })
  await emitLobbyUpdate(io, room.code)
  sendRoom(req, res, await findRoomByCode(room.code))
}
