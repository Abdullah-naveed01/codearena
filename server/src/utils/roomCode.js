import crypto from 'crypto'

// No 0/O or 1/I/L, so codes are easy to read out loud and type
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const ROOM_CODE_LENGTH = 6
export const ROOM_CODE_REGEX = new RegExp(`^[${ALPHABET}]{${ROOM_CODE_LENGTH}}$`)

export function generateRoomCode() {
  let code = ''
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ALPHABET[crypto.randomInt(ALPHABET.length)]
  }
  return code
}

// Turn user input like " abc123 " into "ABC123"
export function normalizeRoomCode(input) {
  return typeof input === 'string' ? input.trim().toUpperCase() : ''
}
