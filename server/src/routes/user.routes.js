import { Router } from 'express'
import { getAvatar, getLeaderboard, getProfile, getUserBattles, updateMe } from '../controllers/user.controller.js'
import { protect } from '../middleware/auth.js'

const router = Router()

// Profile pictures are public: <img> tags cannot send the login token
router.get('/:id/avatar', getAvatar)

// Everything else needs a logged-in user
router.use(protect)

router.get('/leaderboard', getLeaderboard) // global ranking by rating (M2)
router.patch('/me', updateMe) // edit your own name and avatar
router.get('/:id', getProfile) // profile: stats, badges, rating history
router.get('/:id/battles', getUserBattles) // battle history, 10 per page

export default router
