import AppError from './AppError.js'
import { userChannel } from '../sockets/lobby.js'

// Shared by battle and practice Run / Submit

export const MAX_CODE_LENGTH = 64 * 1024 // characters

// Checks { language, code } from a request body. allowedLanguages: the languages that may be used.
export function readCode(body, allowedLanguages) {
  const { language, code } = body ?? {}
  if (!allowedLanguages.includes(language)) {
    throw new AppError(400, 'This language is not allowed here')
  }
  if (typeof code !== 'string' || !code.trim()) {
    throw new AppError(400, 'Write some code first')
  }
  if (code.length > MAX_CODE_LENGTH) {
    throw new AppError(400, 'Your code is too long (max 64 KB)')
  }
  return { language, code }
}

// Users with a run or submission in progress. One at a time per user, in battles and practice
// together, so nobody can flood the code judge (Judge0) with requests.
const busyUsers = new Set()

export async function oneAtATime(userId, job) {
  const key = userId.toString()
  if (busyUsers.has(key)) {
    throw new AppError(429, 'Your previous run is still in progress')
  }
  busyUsers.add(key)
  try {
    return await job()
  } finally {
    busyUsers.delete(key)
  }
}

/*
  Live judging progress for the player who pressed Run / Submit: judge:progress { stage, seconds, backend }
  on their own user:<id> channel (one job per user at a time, so no id is needed).
  At most one update per second (the judge reports on every poll).
*/
export function progressFor(req) {
  const io = req.app.get('io')
  const channel = userChannel(req.user._id.toString())
  let last = null
  return (progress) => {
    const key = `${progress.stage}|${progress.seconds}|${progress.backend}`
    if (key === last) return
    last = key
    io.to(channel).emit('judge:progress', progress)
  }
}
