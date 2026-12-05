import User from '../models/User.js'
import AppError from '../utils/AppError.js'
import { signToken } from '../utils/token.js'
import { validateLogin, validateRegister } from '../utils/validators.js'
import { bannedError } from '../middleware/auth.js'

// POST /api/auth/register
export async function register(req, res) {
  const body = req.body || {}
  const errors = validateRegister(body)
  if (Object.keys(errors).length) {
    throw new AppError(400, 'Please fix the highlighted fields', errors)
  }

  const email = body.email.trim().toLowerCase()
  if (await User.exists({ email })) {
    throw new AppError(409, 'An account with this email already exists', {
      email: 'This email is already registered',
    })
  }

  let user
  try {
    user = await User.create({
      name: body.name.trim(),
      email,
      password: body.password,
      role: body.role || 'player',
    })
  } catch (err) {
    // Two signups with the same email at the same moment: the unique index catches it
    if (err.code === 11000) {
      throw new AppError(409, 'An account with this email already exists', {
        email: 'This email is already registered',
      })
    }
    throw err
  }

  res.status(201).json({ token: signToken(user), user: user.toPublic() })
}

// POST /api/auth/login
export async function login(req, res) {
  const body = req.body || {}
  const errors = validateLogin(body)
  if (Object.keys(errors).length) {
    throw new AppError(400, 'Please fix the highlighted fields', errors)
  }

  const user = await User.findOne({ email: body.email.trim().toLowerCase() }).select('+password')

  // The same message for "no such user" and "wrong password", so nobody can probe which emails exist
  if (!user || !(await user.comparePassword(body.password))) {
    throw new AppError(401, 'Invalid email or password')
  }
  // Checked after the password, so the ban message never reveals which emails exist
  if (user.banned) {
    throw bannedError(user)
  }

  res.json({ token: signToken(user), user: user.toPublic() })
}

// GET /api/auth/me (needs protect)
export async function me(req, res) {
  res.json({ user: req.user.toPublic() })
}
