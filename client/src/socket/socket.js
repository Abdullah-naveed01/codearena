import { io } from 'socket.io-client'
import { TOKEN_KEY } from '../api/client.js'

// One shared Socket.io connection for the whole app, created the first time it is needed.
let socket = null

export function getSocket() {
  if (!socket) {
    socket = io({
      autoConnect: false,
      // Read the token on every (re)connect, so it is always the current one
      auth: (cb) => cb({ token: localStorage.getItem(TOKEN_KEY) }),
    })
  }
  if (!socket.connected) socket.connect()
  return socket
}

// Call on logout
export function disconnectSocket() {
  if (socket) {
    socket.disconnect()
    socket = null
  }
}
