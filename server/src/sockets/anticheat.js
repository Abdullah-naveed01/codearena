import { ACTIVITY_TYPES } from '../models/ActivityLog.js'
import { normalizeRoomCode } from '../utils/roomCode.js'
import { activityCounts, recordActivity } from '../services/anticheat/activity.js'
import { userChannel } from './lobby.js'
import { adminWatchChannel } from './battle.js'

// The same event type from one socket is counted at most once per second (a burst of blur/focus is one event)
const MIN_EVENT_GAP_MS = 1000
const MAX_PASTE_CHARS = 1_000_000

/*
  Anti-cheat events (M12).
  client -> server
    anticheat:event { code, type, chars?, lines? }, ack
        type: tab_switch | window_blur | paste. The ack callback gets { ok, count }:
        count = how many events this player has in this battle (shown in the player's warning).
  server -> client (only to the room's host, on user:<hostId>)
    anticheat:update { code, counts }   new suspicious-activity counts per player
        (also to admins watching the battle read-only, on admin-watch:<CODE>)
*/
export function registerAntiCheatHandlers(io, socket) {
  const user = socket.data.user
  const lastEventAt = new Map() // type -> time of the last event from this socket

  socket.on('anticheat:event', async (payload = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {}
    const { type } = payload
    if (!ACTIVITY_TYPES.includes(type)) return reply({ ok: false })

    const now = Date.now()
    if (now - (lastEventAt.get(type) ?? 0) < MIN_EVENT_GAP_MS) return reply({ ok: false })
    lastEventAt.set(type, now)

    // Paste size only: whole numbers within sensible bounds (the pasted text itself is never sent)
    const size = (n) => (Number.isInteger(n) && n >= 0 ? Math.min(n, MAX_PASTE_CHARS) : null)

    try {
      const code = normalizeRoomCode(payload.code)
      const result = await recordActivity({
        code,
        userId: user.id,
        type,
        chars: size(payload.chars),
        lines: size(payload.lines),
      })
      reply({ ok: result.ok, count: result.count ?? 0 })

      if (result.ok) {
        const counts = await activityCounts(result.battle._id)
        io.to(userChannel(result.battle.host.toString())).to(adminWatchChannel(code)).emit('anticheat:update', { code, counts })
      }
    } catch (err) {
      console.error('anticheat:event failed', err)
      reply({ ok: false })
    }
  })
}
