import { Router } from 'express'
import { listUsers } from '../controllers/admin.controller.js'
import { protect, requireRole } from '../middleware/auth.js'

const router = Router()

// Every route in this file requires a logged-in admin
router.use(protect, requireRole('admin'))

router.get('/users', listUsers)

export default router
