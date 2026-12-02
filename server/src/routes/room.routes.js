import { Router } from 'express'
import {
  createRoom,
  getRoom,
  joinRoom,
  kickPlayer,
  leaveRoom,
  startBattle,
} from '../controllers/room.controller.js'
import { protect, requireRole } from '../middleware/auth.js'

const router = Router()

// Every room route needs a logged-in user
router.use(protect)

router.post('/', requireRole('host'), createRoom)
router.post('/join', joinRoom)
router.get('/:code', getRoom)
router.post('/:code/leave', leaveRoom)
router.post('/:code/kick', kickPlayer)
router.post('/:code/start', startBattle)

export default router
