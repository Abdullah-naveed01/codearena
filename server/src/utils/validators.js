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

const DIFFICULTIES = ['easy', 'medium', 'hard']
const LANGUAGES = ['javascript', 'python', 'cpp']

// Checks room settings and returns { errors, settings } with cleaned-up values.
// Missing fields fall back to defaults.
export function validateRoomSettings(input = {}) {
  const errors = {}
  const settings = {}

  const topic = input.topic === undefined ? 'Any' : input.topic
  if (typeof topic !== 'string' || topic.trim().length > 100) {
    errors.topic = 'Topic must be text of at most 100 characters'
  } else {
    settings.topic = topic.trim() || 'Any'
  }

  const difficulty = input.difficulty ?? 'medium'
  if (!DIFFICULTIES.includes(difficulty)) {
    errors.difficulty = 'Difficulty must be easy, medium or hard'
  } else {
    settings.difficulty = difficulty
  }

  const timeLimit = Number(input.timeLimit ?? 30)
  if (!Number.isInteger(timeLimit) || timeLimit < 5 || timeLimit > 120) {
    errors.timeLimit = 'Time limit must be a whole number from 5 to 120 minutes'
  } else {
    settings.timeLimit = timeLimit
  }

  const maxPlayers = Number(input.maxPlayers ?? 10)
  if (!Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 50) {
    errors.maxPlayers = 'Max players must be a whole number from 2 to 50'
  } else {
    settings.maxPlayers = maxPlayers
  }

  const maxAttempts = Number(input.maxAttempts ?? 3)
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) {
    errors.maxAttempts = 'Max attempts must be a whole number from 1 to 10'
  } else {
    settings.maxAttempts = maxAttempts
  }

  const problemSource = input.problemSource ?? 'bank'
  if (!['bank', 'ai'].includes(problemSource)) {
    errors.problemSource = 'Problem source must be bank or ai'
  } else {
    settings.problemSource = problemSource
  }

  const languages = input.languages ?? LANGUAGES
  if (
    !Array.isArray(languages) ||
    languages.length === 0 ||
    !languages.every((l) => LANGUAGES.includes(l))
  ) {
    errors.languages = 'Pick at least one language: javascript, python or cpp'
  } else {
    settings.languages = [...new Set(languages)]
  }

  return { errors, settings }
}
