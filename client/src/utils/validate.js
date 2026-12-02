// Client-side checks that mirror the server's rules (the server checks again anyway)
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateSignup({ name, email, password, confirmPassword }) {
  const errors = {}
  if (name.trim().length < 2) errors.name = 'Name must be at least 2 characters'
  else if (name.trim().length > 50) errors.name = 'Name must be at most 50 characters'
  if (!EMAIL_REGEX.test(email.trim())) errors.email = 'Please enter a valid email address'
  if (password.length < 6) errors.password = 'Password must be at least 6 characters'
  else if (password.length > 72) errors.password = 'Password must be at most 72 characters'
  if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match'
  return errors
}

export function validateLogin({ email, password }) {
  const errors = {}
  if (!EMAIL_REGEX.test(email.trim())) errors.email = 'Please enter a valid email address'
  if (!password) errors.password = 'Password is required'
  return errors
}
