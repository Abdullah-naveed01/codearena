import http from 'http'
import { Server } from 'socket.io'
import app from './app.js'
import { env } from './config/env.js'
import { connectDB } from './config/db.js'
import { registerSockets } from './sockets/index.js'
import { initBattleEngine, resumeBattles } from './services/battle/battleEngine.js'
import { startPoolRefiller } from './services/problems/problemPool.js'
import { initReviewQueue } from './services/ai/reviewQueue.js'
import { describeJudge } from './services/judge/runner.js'

if (!env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Add it to server/.env (see .env.example).')
  process.exit(1)
}

// Which code judge is used (and a loud warning for JUDGE_MODE=local)
describeJudge()

const server = http.createServer(app)

const io = new Server(server, {
  cors: { origin: env.CLIENT_URL },
})
registerSockets(io)

// Lets controllers send socket events: req.app.get('io')
app.set('io', io)
initBattleEngine(io)
initReviewQueue(io) // M9: sends review:update when an AI review is ready

await connectDB()
// Battles that were running when the server stopped: restart their timers
await resumeBattles()
// Keep a few checked AI problems ready, so "New AI problem" rooms do not wait for Gemini
startPoolRefiller()

server.listen(env.PORT, () => {
  console.log(`Server running on http://localhost:${env.PORT}`)
})
