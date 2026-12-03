import { Router } from 'express'
import { getMyBattles } from '../controllers/battle.controller.js'
import { protect } from '../middleware/auth.js'

const router = Router()

router.use(protect)

// The logged-in user's rating, running battle and recent results (dashboard)
router.get('/mine', getMyBattles)

export default router
