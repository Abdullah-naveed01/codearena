import express from 'express'
import cors from 'cors'
import { env } from './config/env.js'
import healthRoutes from './routes/health.routes.js'
import authRoutes from './routes/auth.routes.js'
import adminRoutes from './routes/admin.routes.js'
import roomRoutes from './routes/room.routes.js'
import battleRoutes from './routes/battle.routes.js'
import userRoutes from './routes/user.routes.js'
import practiceRoutes from './routes/practice.routes.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'

const app = express()

app.use(cors({ origin: env.CLIENT_URL }))
app.use(express.json({ limit: '256kb' })) // room for a 64 KB code submission

app.use('/api/health', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/rooms', roomRoutes)
app.use('/api/battles', battleRoutes)
app.use('/api/users', userRoutes)
app.use('/api/practice', practiceRoutes)

app.use(notFound)
app.use(errorHandler)

export default app
