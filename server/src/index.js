import http from 'http'
import { Server } from 'socket.io'
import app from './app.js'
import { env } from './config/env.js'
import { connectDB } from './config/db.js'
import { registerSockets } from './sockets/index.js'

const server = http.createServer(app)

const io = new Server(server, {
  cors: { origin: env.CLIENT_URL },
})
registerSockets(io)

await connectDB()

server.listen(env.PORT, () => {
  console.log(`Server running on http://localhost:${env.PORT}`)
})
