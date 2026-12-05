import { Router } from 'express'
import {
  createRoom,
  getKickedPlayers,
  getRoom,
  joinRoom,
  kickPlayer,
  leaveRoom,
  previewProblem,
  startBattle,
  unkickPlayer,
} from '../controllers/room.controller.js'
import { getProblem, runCode, submitCode } from '../controllers/judge.controller.js'
import { endBattle, getBattle } from '../controllers/battle.controller.js'
import { exportResults } from '../controllers/export.controller.js'
import { getAntiCheatReport } from '../controllers/anticheat.controller.js'
import { getBattleReviews, retryBattleReview } from '../controllers/review.controller.js'
import { notAdmin, protect, requireRole } from '../middleware/auth.js'

const router = Router()

// Every room route needs a logged-in user
router.use(protect)

// Admins manage the platform and do not play (M12): they cannot create, join, run or submit.
// They can still open any battle read-only (GET /:code/battle, /problem, /anticheat) and Results.
router.post('/', requireRole('host'), createRoom)
router.post('/join', notAdmin, joinRoom)
router.get('/:code', getRoom)
router.post('/:code/leave', leaveRoom)
router.post('/:code/kick', kickPlayer)
router.get('/:code/kicked', getKickedPlayers) // M11: removed players, and "Allow back"
router.post('/:code/unkick', unkickPlayer)
router.post('/:code/problem/preview', previewProblem) // M4: the host generates a problem to look at
router.post('/:code/start', notAdmin, startBattle)

// Battle: problem, run and submit (M6)
router.get('/:code/problem', getProblem)
router.post('/:code/run', notAdmin, runCode)
router.post('/:code/submit', notAdmin, submitCode)

// Battle state, leaderboard and results (M7, M8)
router.get('/:code/battle', getBattle)
router.post('/:code/end', endBattle)
router.get('/:code/results/export', exportResults) // M11: ?format=csv or xlsx (host only)
router.get('/:code/anticheat', getAntiCheatReport) // M12: suspicious activity + plagiarism (host or admin)

// AI code reviews (M9): your own, or every one for the host and admins
router.get('/:code/reviews', getBattleReviews)
router.post('/:code/reviews/retry', retryBattleReview)

export default router
