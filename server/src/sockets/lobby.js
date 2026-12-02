import Room from '../models/Room.js'
import { normalizeRoomCode } from '../utils/roomCode.js'

// Socket.io room names
export const lobbyChannel = (code) => `room:${code}`
export const userChannel = (userId) => `user:${userId}`

// Load a room with host and player names filled in
export function findRoomByCode(code) {
  return Room.findOne({ code }).populate('host', 'name rating').populate('players', 'name rating')
}

// Ids of users who currently have this lobby open
export async function getOnlineIds(io, code) {
  const sockets = await io.in(lobbyChannel(code)).fetchSockets()
  return new Set(sockets.map((s) => s.data.user.id))
}

// Send the latest room state (player list + who is online) to everyone in the lobby
export async function emitLobbyUpdate(io, code) {
  const room = await findRoomByCode(code)
  if (!room) return
  const onlineIds = await getOnlineIds(io, code)
  io.to(lobbyChannel(code)).emit('lobby:update', { room: room.toPublic(onlineIds) })
}

/*
  Lobby events
  client -> server
    lobby:subscribe   { code }  start receiving updates for a room (must be its host or a player)
    lobby:unsubscribe { code }  stop receiving updates
  server -> client
    lobby:update  { room }      the room changed (players joined/left/kicked, someone came online)
    lobby:kicked  { code }      you were removed by the host
    lobby:closed  { code }      the host closed the room
    lobby:error   { message }
    battle:started { code }     the host started the battle; players move to the arena page
  Joining, leaving, kicking and starting happen through the REST API; the controllers then
  call emitLobbyUpdate so everyone sees the change instantly.
*/
export function registerLobbyHandlers(io, socket) {
  const user = socket.data.user

  socket.on('lobby:subscribe', async (payload = {}) => {
    try {
      const code = normalizeRoomCode(payload.code)
      const room = await Room.findOne({ code })
      if (!room) return socket.emit('lobby:error', { message: 'Room not found' })
      if (!room.isHost(user.id) && !room.hasPlayer(user.id)) {
        return socket.emit('lobby:error', { message: 'You are not in this room' })
      }
      socket.join(lobbyChannel(code))
      await emitLobbyUpdate(io, code)
    } catch (err) {
      console.error('lobby:subscribe failed', err)
      socket.emit('lobby:error', { message: 'Could not connect to the lobby' })
    }
  })

  socket.on('lobby:unsubscribe', async (payload = {}) => {
    const code = normalizeRoomCode(payload.code)
    if (!socket.rooms.has(lobbyChannel(code))) return
    socket.leave(lobbyChannel(code))
    await emitLobbyUpdate(io, code).catch((err) => console.error(err))
  })

  // When a tab closes, tell the lobbies it was in so the "online" dot updates
  let lobbyCodes = []
  socket.on('disconnecting', () => {
    lobbyCodes = [...socket.rooms]
      .filter((r) => r.startsWith('room:'))
      .map((r) => r.slice('room:'.length))
  })
  socket.on('disconnect', () => {
    for (const code of lobbyCodes) {
      emitLobbyUpdate(io, code).catch((err) => console.error(err))
    }
  })
}
