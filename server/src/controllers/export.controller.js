import Battle from '../models/Battle.js'
import Room from '../models/Room.js'
import AppError from '../utils/AppError.js'
import { normalizeRoomCode } from '../utils/roomCode.js'
import { toPublicBattle } from '../services/battle/battleEngine.js'
import { resultRows, toCsv, toXlsx } from '../services/battle/resultsExport.js'

const FORMATS = {
  csv: 'text/csv; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

// GET /api/rooms/:code/results/export?format=csv|xlsx  (the room's host, or an admin)  M11
// Final results once the battle has ended; the current standings while it is still running.
export async function exportResults(req, res) {
  const format = req.query.format ?? 'csv'
  if (!FORMATS[format]) throw new AppError(400, 'The format must be csv or xlsx')

  const room = await Room.findOne({ code: normalizeRoomCode(req.params.code) })
  if (!room) throw new AppError(404, 'No room found with this code')
  if (!room.isHost(req.user._id) && req.user.role !== 'admin') {
    throw new AppError(403, 'Only the host can export the results')
  }
  const battle = await Battle.findOne({ room: room._id }).select('-participants.draft')
  if (!battle) throw new AppError(404, 'This room has no battle')

  const languages = new Map(battle.participants.map((p) => [p.user.toString(), p.bestLanguage]))
  const rows = resultRows(toPublicBattle(battle).leaderboard, languages)
  const file = format === 'csv' ? Buffer.from(toCsv(rows), 'utf8') : await toXlsx(rows, battle, room)

  res.set({
    'Content-Type': FORMATS[format],
    'Content-Disposition': `attachment; filename="codearena-${battle.code}-results.${format}"`,
  })
  res.send(file)
}
