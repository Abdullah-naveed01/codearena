import { Router } from 'express'
import { getPracticeProblem, listProblems, nextUnsolved, runPractice, submitPractice } from '../controllers/practice.controller.js'
import { protect } from '../middleware/auth.js'

const router = Router()

router.use(protect)

// Practice Mode & Problem Bank (M10)
router.get('/problems', listProblems) // the problem bank, with "solved" for this user
router.get('/problems/:id', getPracticeProblem) // one problem (no hidden tests) + recent practice submits
router.get('/problems/:id/next', nextUnsolved) // "Next Unsolved Problem" (same difficulty first)
router.post('/problems/:id/run', runPractice) // examples only
router.post('/problems/:id/submit', submitPractice) // every test, saved as a practice submission

export default router
