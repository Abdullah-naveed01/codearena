import { Router } from 'express'
import {
  createRoom,
  getRoom,
  joinRoom,
  kickPlayer,
  leaveRoom,
  previewProblem,
  startBattle,
} from '../controllers/room.controller.js'
import { getProblem, runCode, submitCode } from '../controllers/judge.controller.js'
import { endBattle, getBattle } from '../controllers/battle.controller.js'
import { protect, requireRole } from '../middleware/auth.js'

const router = Router()

// Every room route needs a logged-in user
router.use(protect)

router.post('/', requireRole('host'), createRoom)
router.post('/join', joinRoom)
router.get('/:code', getRoom)
router.post('/:code/leave', leaveRoom)
router.post('/:code/kick', kickPlayer)
router.post('/:code/problem/preview', previewProblem) // M4: the host generates a problem to look at
router.post('/:code/start', startBattle)

// Battle: problem, run and submit (M6)
router.get('/:code/problem', getProblem)
router.post('/:code/run', runCode)
router.post('/:code/submit', submitCode)

// Battle state, leaderboard and results (M7, M8)
router.get('/:code/battle', getBattle)
router.post('/:code/end', endBattle)

export default router
