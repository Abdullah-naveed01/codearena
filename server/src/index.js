import http from 'http'
import { Server } from 'socket.io'
import app from './app.js'
import { env } from './config/env.js'
import { connectDB } from './config/db.js'
import { registerSockets } from './sockets/index.js'

if (!env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Add it to server/.env (see .env.example).')
  process.exit(1)
}

const server = http.createServer(app)

const io = new Server(server, {
  cors: { origin: env.CLIENT_URL },
})
registerSockets(io)

// Lets controllers send socket events: req.app.get('io')
app.set('io', io)

await connectDB()

server.listen(env.PORT, () => {
  console.log(`Server running on http://localhost:${env.PORT}`)
})
