import mongoose from 'mongoose'
import ActivityLog, { ACTIVITY_TYPES } from '../../models/ActivityLog.js'
import Battle from '../../models/Battle.js'
import User from '../../models/User.js'
import { GRACE_PERIOD_MS, isDone } from '../battle/battleEngine.js'

/*
  Anti-cheat activity log (M12): tab switches, window blurs and pastes during a live battle.
  The browser only reports events; the server decides whether they count:
  - the player must be a participant of that battle, and the battle must still be running;
  - players who are done (solved, or out of attempts) are not logged: their editor is locked;
  - at most MAX_EVENTS_PER_PLAYER per player per battle, so a broken or hostile client cannot fill the DB.
  Event counts are only shown to the room's host and to admins, never to other players.
*/
export const MAX_EVENTS_PER_PLAYER = 300

const emptyCounts = () => ({ total: 0, tab_switch: 0, window_blur: 0, paste: 0 })

/*
  Saves one event. Returns { ok: true, battle, count } (count = this player's events in this battle)
  or { ok: false, reason } when it does not count.
*/
export async function recordActivity({ code, userId, type, chars = null, lines = null }) {
  if (!ACTIVITY_TYPES.includes(type)) return { ok: false, reason: 'unknown event' }

  const battle = await Battle.findOne({
    code,
    status: 'live',
    endsAt: { $gt: new Date(Date.now() - GRACE_PERIOD_MS) },
  }).select('_id code host maxAttempts participants.user participants.bestVerdict participants.submissions')
  const me = battle?.findParticipant(userId)
  if (!me) return { ok: false, reason: 'not in a running battle' }
  if (isDone(me, battle.maxAttempts)) return { ok: false, reason: 'finished' }

  const count = await ActivityLog.countDocuments({ battle: battle._id, user: userId })
  if (count >= MAX_EVENTS_PER_PLAYER) return { ok: true, battle, count } // still warn, but stop saving

  await ActivityLog.create({
    battle: battle._id,
    code: battle.code,
    user: userId,
    type,
    at: new Date(),
    chars: type === 'paste' ? chars : null,
    lines: type === 'paste' ? lines : null,
  })
  return { ok: true, battle, count: count + 1 }
}

// Counts per player for one battle: { [userId]: { total, tab_switch, window_blur, paste } }
export async function activityCounts(battleId) {
  const rows = await ActivityLog.aggregate([
    { $match: { battle: new mongoose.Types.ObjectId(String(battleId)) } },
    { $group: { _id: { user: '$user', type: '$type' }, count: { $sum: 1 } } },
  ])
  const counts = {}
  for (const { _id, count } of rows) {
    const id = _id.user.toString()
    counts[id] ??= emptyCounts()
    counts[id][_id.type] = count
    counts[id].total += count
  }
  return counts
}

// The latest events of one battle, newest first, with player names (for the host view and admins)
export async function activityTimeline(battleId, { userId = null, limit = 200 } = {}) {
  const filter = { battle: battleId }
  if (userId) filter.user = userId
  const logs = await ActivityLog.find(filter).sort({ at: -1 }).limit(limit).lean()
  const users = await User.find({ _id: { $in: [...new Set(logs.map((l) => l.user.toString()))] } }).select('name')
  const names = new Map(users.map((u) => [u._id.toString(), u.name]))
  return logs.map((l) => ({
    id: l._id.toString(),
    userId: l.user.toString(),
    name: names.get(l.user.toString()) ?? 'Deleted user',
    type: l.type,
    at: l.at,
    chars: l.chars,
    lines: l.lines,
  }))
}
