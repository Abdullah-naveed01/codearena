import { Router } from 'express'
import { getPracticeProblem, listProblems, nextUnsolved, runPractice, submitPractice } from '../controllers/practice.controller.js'
import { protect } from '../middleware/auth.js'
import { getPracticeReview, requestPracticeReview } from '../controllers/review.controller.js'

const router = Router()

router.use(protect)

// Practice Mode & Problem Bank (M10)
router.get('/problems', listProblems) // the problem bank, with "solved" for this user
router.get('/problems/:id', getPracticeProblem) // one problem (no hidden tests) + recent practice submits
router.get('/problems/:id/next', nextUnsolved) // "Next Unsolved Problem" (same difficulty first)
router.post('/problems/:id/run', runPractice) // examples only
router.post('/problems/:id/submit', submitPractice) // every test, saved as a practice submission

// AI code review of one practice submission (M9): at most 5 a day
router.get('/submissions/:id/review', getPracticeReview)
router.post('/submissions/:id/review', requestPracticeReview)

export default router
