import Battle from '../models/Battle.js'
import Room from '../models/Room.js'
import AppError from '../utils/AppError.js'
import { normalizeRoomCode } from '../utils/roomCode.js'
import { getOnlineIds } from '../sockets/lobby.js'
import { endBattleEarly, toPublicBattle } from '../services/battle/battleEngine.js'

async function findRoom(rawCode) {
  const room = await Room.findOne({ code: normalizeRoomCode(rawCode) })
  if (!room) throw new AppError(404, 'No room found with this code')
  return room
}

// GET /api/rooms/:code/battle  (the host, the room's players and admins; anyone once the battle has ended)
// The battle state and leaderboard. A player also gets their own latest code back, so they can
// continue on another device. Results are shown from this too, once status is "ended".
// Finished results (names, scores, ratings, no code) are open to every logged-in user, so battles
// can be opened from anyone's profile (M2).
export async function getBattle(req, res) {
  const room = await findRoom(req.params.code)
  const userId = req.user._id
  // Admins may watch any running battle read-only, to investigate reports (M12)
  const inRoom = room.isHost(userId) || room.hasPlayer(userId) || req.user.role === 'admin'

  // Loaded with drafts, but only this player's own draft is sent
  const battle = await Battle.findOne({ room: room._id })
  if (!inRoom && battle?.status !== 'ended') {
    throw new AppError(403, 'You are not in this battle')
  }
  if (!battle) throw new AppError(404, 'This room has no battle')
  const me = battle.findParticipant(userId)
  const draft = me?.draft?.language ? { language: me.draft.language, code: me.draft.code } : null

  const onlineIds = await getOnlineIds(req.app.get('io'), room.code)
  res.json({ battle: toPublicBattle(battle, onlineIds), draft })
}

// POST /api/rooms/:code/end  (only this room's host)
export async function endBattle(req, res) {
  const room = await findRoom(req.params.code)
  if (!room.isHost(req.user._id)) {
    throw new AppError(403, 'Only the host can end the battle')
  }
  if (room.status !== 'live') {
    throw new AppError(400, 'This battle is not running')
  }
  await endBattleEarly(room.code)
  res.json({ message: 'The battle is ending' })
}

// GET /api/battles/mine
// For the dashboard: the user's rating, a battle they can rejoin, and their recent results.
export async function getMyBattles(req, res) {
  const userId = req.user._id

  const running = await Battle.findOne({
    $or: [{ 'participants.user': userId }, { host: userId }],
    status: { $in: ['live', 'finishing'] },
  }).select('code host')

  const recent = await Battle.find({ 'participants.user': userId, status: 'ended' })
    .select('-participants.draft')
    .sort({ endedAt: -1 })
    .limit(10)

  res.json({
    rating: req.user.rating,
    active: running ? { code: running.code, asHost: running.host.equals(userId) } : null,
    recent: recent.map((battle) => {
      const me = battle.findParticipant(userId)
      return {
        code: battle.code,
        problemTitle: battle.problem.title,
        endedAt: battle.endedAt,
        rank: me.rank,
        players: battle.participants.length,
        passed: me.bestPassed,
        total: battle.totalTests,
        bestVerdict: me.bestVerdict,
        ratingChange: me.ratingChange,
        ratingAfter: me.ratingAfter,
      }
    }),
  })
}
