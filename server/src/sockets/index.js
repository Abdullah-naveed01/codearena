// Socket.io setup. Lobby and battle events will be added in later modules (M3, M7).
export function registerSockets(io) {
  io.on('connection', (socket) => {
    console.log('Socket connected:', socket.id)

    socket.on('disconnect', () => {
      console.log('Socket disconnected:', socket.id)
    })
  })
}
