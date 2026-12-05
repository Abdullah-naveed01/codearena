import Battle from '../models/Battle.js'
import User from '../models/User.js'
import { normalizeRoomCode } from '../utils/roomCode.js'
import { reviewChannel } from '../services/ai/reviewQueue.js'

/*
  AI Code Review events (M9).
  client -> server
    review:watch   { code }   the battle's host or an admin opens the results: get every review live
    review:unwatch { code }
  server -> client
    review:update  { review } a review is ready (or failed). Sent to the player (user:<id>) always,
                              and to the host / admins watching the battle (reviews:<CODE>).
  Players need no watch: their own reviews come on their private user:<id> channel.
*/
export function registerReviewHandlers(io, socket) {
  const user = socket.data.user

  socket.on('review:watch', async (payload = {}) => {
    try {
      const code = normalizeRoomCode(payload.code)
      const battle = await Battle.findOne({ code }).select('host')
      if (!battle) return
      // The role is read from the database: it may have changed since the socket connected
      const isHost = battle.host.toString() === user.id
      const isAdmin = !isHost && (await User.findById(user.id).select('role'))?.role === 'admin'
      if (isHost || isAdmin) socket.join(reviewChannel(code))
    } catch (err) {
      console.error('review:watch failed', err)
    }
  })

  socket.on('review:unwatch', (payload = {}) => {
    socket.leave(reviewChannel(normalizeRoomCode(payload.code)))
  })
}
