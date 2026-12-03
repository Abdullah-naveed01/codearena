import User from '../models/User.js'
import { verifyToken } from '../utils/token.js'
import { registerLobbyHandlers, userChannel } from './lobby.js'
import { registerBattleHandlers } from './battle.js'

export function registerSockets(io) {
  // Every socket must send its JWT: io({ auth: { token } })
  io.use(async (socket, next) => {
    try {
      const payload = verifyToken(socket.handshake.auth?.token)
      const user = await User.findById(payload.id)
      if (!user) return next(new Error('Account not found'))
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
  })
}
