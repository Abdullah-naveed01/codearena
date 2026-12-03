import Room, { LANGUAGES } from '../models/Room.js'
import { normalizeRoomCode } from '../utils/roomCode.js'
import { emitBattleUpdate, findBattle, saveDraft } from '../services/battle/battleEngine.js'
import { lobbyChannel } from './lobby.js'

const MAX_CODE_LENGTH = 64 * 1024

/*
  Battle events (M7). The battle uses the same Socket.io channel as the lobby: room:<CODE>.
  client -> server
    battle:join { code }                      open the arena or host view (host or players only).
                                              Also sent again after a reconnect, so a player who
                                              dropped out comes straight back into the battle.
    battle:leave { code }                     left the page (shows the player as offline)
    battle:code { code, language, source }    the code in the player's editor, every few seconds
  server -> client
    battle:update / battle:timer / battle:ended (see services/battle/battleEngine.js)
    battle:error { message }
*/
export function registerBattleHandlers(io, socket) {
  const user = socket.data.user

  socket.on('battle:join', async (payload = {}) => {
    try {
      const code = normalizeRoomCode(payload.code)
      const room = await Room.findOne({ code })
      if (!room || (!room.isHost(user.id) && !room.hasPlayer(user.id))) {
        return socket.emit('battle:error', { message: 'You are not in this battle' })
      }
      if (!(await findBattle({ code }))) {
        return socket.emit('battle:error', { message: 'This battle has not started' })
      }
      socket.join(lobbyChannel(code))
      await emitBattleUpdate(code) // everyone sees this player come online
    } catch (err) {
      console.error('battle:join failed', err)
      socket.emit('battle:error', { message: 'Could not connect to the battle' })
    }
  })

  socket.on('battle:leave', async (payload = {}) => {
    const code = normalizeRoomCode(payload.code)
    if (!socket.rooms.has(lobbyChannel(code))) return
    socket.leave(lobbyChannel(code))
    await emitBattleUpdate(code).catch((err) => console.error(err))
  })

  socket.on('battle:code', async (payload = {}) => {
    const { language, source } = payload
    if (!LANGUAGES.includes(language) || typeof source !== 'string' || source.length > MAX_CODE_LENGTH) return
    try {
      // Only saved if this user is a player in a battle that is still running
      await saveDraft(normalizeRoomCode(payload.code), user.id, language, source)
    } catch (err) {
      console.error('battle:code failed', err)
    }
  })

  // When a player's tab closes, the host view and leaderboard show them as offline
  let battleCodes = []
  socket.on('disconnecting', () => {
    battleCodes = [...socket.rooms].filter((r) => r.startsWith('room:')).map((r) => r.slice('room:'.length))
  })
  socket.on('disconnect', () => {
    for (const code of battleCodes) {
      emitBattleUpdate(code).catch((err) => console.error(err))
    }
  })
}
