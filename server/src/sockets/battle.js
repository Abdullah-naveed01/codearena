import Battle from '../models/Battle.js'
import Room, { LANGUAGES } from '../models/Room.js'
import User from '../models/User.js'
import { normalizeRoomCode } from '../utils/roomCode.js'
import { emitBattleUpdate, findBattle, saveDraft } from '../services/battle/battleEngine.js'
import { lobbyChannel } from './lobby.js'

const MAX_CODE_LENGTH = 64 * 1024

// M12: admins watching a battle read-only also get the live suspicious-activity counts here
export const adminWatchChannel = (code) => `admin-watch:${code}`

// Read from the database, not from the socket: a role can change while the socket stays open
async function isAdmin(userId) {
  const user = await User.findById(userId).select('role')
  return user?.role === 'admin'
}

// M11: the host watching one player's code. Only the host's socket ever joins this channel.
export const spectateChannel = (code, userId) => `spectate:${code}:${userId}`

function leaveSpectating(socket) {
  for (const channel of socket.rooms) if (channel.startsWith('spectate:')) socket.leave(channel)
}

/*
  Battle events (M7). The battle uses the same Socket.io channel as the lobby: room:<CODE>.
  client -> server
    battle:join { code }                      open the arena or host view (host, players, or an admin watching read-only).
                                              Also sent again after a reconnect, so a player who
                                              dropped out comes straight back into the battle.
    battle:leave { code }                     left the page (shows the player as offline)
    battle:code { code, language, source }    the code in the player's editor, every few seconds
    spectate:watch { code, userId }           (host or admin, M11) watch one player's code live
    spectate:stop                             stop watching
  server -> client
    battle:update / battle:timer / battle:ended (see services/battle/battleEngine.js)
    spectate:code { code, userId, language, source, savedAt }   the watched player's latest code:
                                              sent at once on spectate:watch, then every time the
                                              player's editor sends its code (1.5 s after typing stops)
    battle:error { message }
  Players' code is never sent to other players: only the room's host can spectate.
*/
export function registerBattleHandlers(io, socket) {
  const user = socket.data.user

  socket.on('battle:join', async (payload = {}) => {
    try {
      const code = normalizeRoomCode(payload.code)
      const room = await Room.findOne({ code })
      const inRoom = room && (room.isHost(user.id) || room.hasPlayer(user.id))
      // Admins may watch any battle read-only (M12): they get the same updates as the host view
      const watchingAsAdmin = room && !inRoom && (await isAdmin(user.id))
      if (!inRoom && !watchingAsAdmin) {
        return socket.emit('battle:error', { message: 'You are not in this battle' })
      }
      if (!(await findBattle({ code }))) {
        return socket.emit('battle:error', { message: 'This battle has not started' })
      }
      socket.join(lobbyChannel(code))
      if (watchingAsAdmin) socket.join(adminWatchChannel(code))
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
    socket.leave(adminWatchChannel(code))
    await emitBattleUpdate(code).catch((err) => console.error(err))
  })

  socket.on('battle:code', async (payload = {}) => {
    const { language, source } = payload
    if (!LANGUAGES.includes(language) || typeof source !== 'string' || source.length > MAX_CODE_LENGTH) return
    try {
      // Only saved if this user is a player in a battle that is still running
      const code = normalizeRoomCode(payload.code)
      const saved = await saveDraft(code, user.id, language, source)
      // The host may be watching this player (M11)
      if (saved) {
        io.to(spectateChannel(code, user.id)).emit('spectate:code', {
          code,
          userId: user.id,
          language,
          source,
          savedAt: new Date(),
        })
      }
    } catch (err) {
      console.error('battle:code failed', err)
    }
  })

  socket.on('spectate:watch', async (payload = {}) => {
    try {
      const code = normalizeRoomCode(payload.code)
      const userId = String(payload.userId ?? '')
      const room = await Room.findOne({ code })
      if (!room || (!room.isHost(user.id) && !(await isAdmin(user.id)))) {
        return socket.emit('battle:error', { message: "Only the host can watch players' code" })
      }
      const battle = await Battle.findOne({ code, status: { $in: ['live', 'finishing'] } }).select(
        'participants.user participants.draft'
      )
      const player = battle?.findParticipant(userId)
      if (!player) return socket.emit('battle:error', { message: 'That player is not in a running battle' })

      leaveSpectating(socket) // one player at a time
      socket.join(spectateChannel(code, userId))
      socket.emit('spectate:code', {
        code,
        userId,
        language: player.draft?.language ?? null,
        source: player.draft?.code ?? '',
        savedAt: player.draft?.savedAt ?? null,
      })
    } catch (err) {
      console.error('spectate:watch failed', err)
      socket.emit('battle:error', { message: "Could not load the player's code" })
    }
  })

  socket.on('spectate:stop', () => leaveSpectating(socket))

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
