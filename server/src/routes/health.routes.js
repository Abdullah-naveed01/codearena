import { Router } from 'express'
import mongoose from 'mongoose'

const router = Router()

// GET /api/health: lets the client check that the server is up
router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    time: new Date().toISOString(),
  })
})

export default router
