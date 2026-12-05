import { Router } from 'express'
import { getMyBattles } from '../controllers/battle.controller.js'
import { getClassAnalytics, getHostedBattles } from '../controllers/host.controller.js'
import { protect, requireRole } from '../middleware/auth.js'

const router = Router()

router.use(protect)

// The logged-in user's rating, running battle and recent results (dashboard)
router.get('/mine', getMyBattles)

// M11 Teacher dashboard: the host's own battles ("My Rooms") and class analytics
router.get('/hosted', requireRole('host'), getHostedBattles)
router.get('/analytics', requireRole('host'), getClassAnalytics)

export default router
