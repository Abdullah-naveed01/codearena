import { Router } from 'express'
import { banUser, changeRole, getStats, listUsers, unbanUser } from '../controllers/admin.controller.js'
import { deleteProblem, getProblem, listProblems, updateProblem } from '../controllers/adminProblems.controller.js'
import {
  getPlagiarismFlag,
  listActivity,
  listPlagiarism,
  reviewPlagiarismFlag,
} from '../controllers/adminReports.controller.js'
import { protect, requireRole } from '../middleware/auth.js'

const router = Router()

// Every route in this file requires a logged-in admin (M12 Admin panel)
router.use(protect, requireRole('admin'))

router.get('/stats', getStats)

// Users: list/search, change role, ban/unban
router.get('/users', listUsers)
router.patch('/users/:id/role', changeRole)
router.post('/users/:id/ban', banUser)
router.post('/users/:id/unban', unbanUser)

// Problems: list, view, feature for Practice, delete
router.get('/problems', listProblems)
router.get('/problems/:id', getProblem)
router.patch('/problems/:id', updateProblem)
router.delete('/problems/:id', deleteProblem)

// Reports: suspicious activity and plagiarism flags
router.get('/flags/activity', listActivity)
router.get('/flags/plagiarism', listPlagiarism)
router.get('/flags/plagiarism/:id', getPlagiarismFlag)
router.patch('/flags/plagiarism/:id', reviewPlagiarismFlag)

export default router
