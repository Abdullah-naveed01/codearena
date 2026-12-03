// The server's clock minus this computer's clock. The server sends its time with every battle
// update and every 15 seconds, so each timer counts down to the same moment on every screen,
// even if a computer's clock is wrong.
export function clockOffsetFrom(serverTime) {
  return serverTime ? new Date(serverTime).getTime() - Date.now() : 0
}
