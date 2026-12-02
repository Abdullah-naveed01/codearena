const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Each validator returns an object of { field: message }. An empty object means valid.

export function validateRegister({ name, email, password, role }) {
  const errors = {}

  if (typeof name !== 'string' || name.trim().length < 2) {
    errors.name = 'Name must be at least 2 characters'
  } else if (name.trim().length > 50) {
    errors.name = 'Name must be at most 50 characters'
  }

  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.email = 'Please enter a valid email address'
  }

  if (typeof password !== 'string' || password.length < 6) {
    errors.password = 'Password must be at least 6 characters'
  } else if (password.length > 72) {
    // bcrypt only uses the first 72 bytes
    errors.password = 'Password must be at most 72 characters'
  }

  // Admins are never created through public signup
  if (role !== undefined && !['player', 'host'].includes(role)) {
    errors.role = 'Role must be player or host'
  }

  return errors
}

export function validateLogin({ email, password }) {
  const errors = {}

  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.email = 'Please enter a valid email address'
  }

  if (typeof password !== 'string' || password.length === 0) {
    errors.password = 'Password is required'
  }

  return errors
}
