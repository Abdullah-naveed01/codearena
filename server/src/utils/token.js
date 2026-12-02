import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

const EXPIRES_IN = '7d'

export function signToken(user) {
  return jwt.sign({ id: user._id.toString(), role: user.role }, env.JWT_SECRET, {
    expiresIn: EXPIRES_IN,
  })
}

// Throws if the token is invalid or expired
export function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET)
}
