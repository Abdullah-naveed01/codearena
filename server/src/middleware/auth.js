import User from '../models/User.js'
import AppError from '../utils/AppError.js'
import { verifyToken } from '../utils/token.js'

// Requires a valid "Authorization: Bearer <token>" header and sets req.user
export async function protect(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ')
  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'Not logged in. Please log in to continue.')
  }

  let payload
  try {
    payload = verifyToken(token)
  } catch {
    throw new AppError(401, 'Your session is invalid or has expired. Please log in again.')
  }

  // Load the user fresh, so deleted users and changed roles take effect immediately
  const user = await User.findById(payload.id)
  if (!user) {
    throw new AppError(401, 'This account no longer exists.')
  }
  // M12: a ban takes effect on the very next request
  if (user.banned) {
    throw bannedError(user)
  }

  req.user = user
  next()
}

// A 403 marked banned: true, so the client knows to log out and show the message (M12)
export function bannedError(user) {
  const err = new AppError(403, user.banMessage())
  err.banned = true
  return err
}

// Admins manage the platform and do not play (M12): use after protect on create/join/run/submit
export function notAdmin(req, res, next) {
  if (req.user.role === 'admin') {
    throw new AppError(403, 'Admins manage the platform and cannot play. Use a player or host account to play.')
  }
  next()
}

// Use after protect: requireRole('admin') or requireRole('admin', 'host')
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, 'You do not have permission to do this.')
    }
    next()
  }
}
