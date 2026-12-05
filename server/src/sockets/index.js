import User from '../models/User.js'
import { verifyToken } from '../utils/token.js'
import { registerLobbyHandlers, userChannel } from './lobby.js'
import { registerBattleHandlers } from './battle.js'
import { registerAntiCheatHandlers } from './anticheat.js'
import { registerReviewHandlers } from './review.js'

export function registerSockets(io) {
  // Every socket must send its JWT: io({ auth: { token } })
  io.use(async (socket, next) => {
    try {
      const payload = verifyToken(socket.handshake.auth?.token)
      const user = await User.findById(payload.id)
      if (!user) return next(new Error('Account not found'))
      if (user.banned) {
        // err.data reaches the client's connect_error handler, which logs out and shows the message
        const err = new Error(user.banMessage())
        err.data = { banned: true }
        return next(err)
      }
      socket.data.user = { id: user._id.toString(), name: user.name, role: user.role }
      next()
    } catch {
      next(new Error('Not logged in'))
    }
  })

  io.on('connection', (socket) => {
    // A private channel per user, so the server can message one person (e.g. "you were kicked")
    socket.join(userChannel(socket.data.user.id))

    registerLobbyHandlers(io, socket)
    registerBattleHandlers(io, socket)
    registerAntiCheatHandlers(io, socket)
    registerReviewHandlers(io, socket)
  })
}
