import mongoose from 'mongoose'
import Battle from '../models/Battle.js'
import PlagiarismFlag from '../models/PlagiarismFlag.js'
import Room from '../models/Room.js'
import AppError from '../utils/AppError.js'
import { normalizeRoomCode } from '../utils/roomCode.js'
import { activityCounts, activityTimeline } from '../services/anticheat/activity.js'
import { describeFlags } from '../services/anticheat/flags.js'

/*
  GET /api/rooms/:code/anticheat  (the room's host, or an admin)  M12
  { counts: { [userId]: { total, tab_switch, window_blur, paste } }, timeline: [...latest events],
    plagiarism: [...flags], plagiarismCheckedAt }
  ?userId= limits the timeline to one player.
  Never sent to players: suspicious activity is for the teacher to look into, not for the class to see.
*/
export async function getAntiCheatReport(req, res) {
  const room = await Room.findOne({ code: normalizeRoomCode(req.params.code) })
  if (!room) throw new AppError(404, 'No room found with this code')
  if (!room.isHost(req.user._id) && req.user.role !== 'admin') {
    throw new AppError(403, 'Only the host can see suspicious activity')
  }
  const battle = await Battle.findOne({ room: room._id }).select('_id plagiarismCheckedAt')
  if (!battle) throw new AppError(404, 'This room has no battle')

  const userId = mongoose.isValidObjectId(req.query.userId) ? String(req.query.userId) : null
  const [counts, timeline, flags] = await Promise.all([
    activityCounts(battle._id),
    activityTimeline(battle._id, { userId }),
    PlagiarismFlag.find({ battle: battle._id }).sort({ similarity: -1 }).lean(),
  ])

  res.json({
    counts,
    timeline,
    plagiarism: await describeFlags(flags),
    plagiarismCheckedAt: battle.plagiarismCheckedAt,
  })
}
