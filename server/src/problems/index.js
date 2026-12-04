import Problem from '../models/Problem.js'
import AppError from '../utils/AppError.js'
import { SAMPLE_PROBLEM } from './sampleProblem.js'

/*
  Loading problems for the judge. A problem never changes once it is saved, so loaded problems
  are kept in memory: Run and Submit do not read the database every time.
  The objects returned here include hiddenTests: server only.
*/
const cache = new Map() // problem id -> plain object
const MAX_CACHED = 100

export async function getProblemById(id) {
  const key = id.toString()
  if (!cache.has(key)) {
    const doc = await Problem.findById(key).select('+hiddenTests').lean()
    if (!doc) throw new AppError(500, 'The problem for this battle is missing from the database')
    if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value) // forget the oldest
    cache.set(key, { ...doc, id: key })
  }
  return cache.get(key)
}

// The problem of a room: the one the host chose before starting (see the problem preview).
// Rooms started before M4 have none, so they keep using the built-in sample.
export async function getProblemForRoom(room) {
  if (!room.problem) return SAMPLE_PROBLEM
  return getProblemById(room.problem)
}

// The built-in sample problem, saved in the problems collection the first time it is needed.
// Used as the last fallback when the AI fails and no saved problem fits.
export async function ensureSampleProblem() {
  const { id, ...fields } = SAMPLE_PROBLEM
  return Problem.findOneAndUpdate(
    { slug: id },
    { $setOnInsert: { ...fields, slug: id, source: 'builtin', topic: 'Arrays' } },
    { upsert: true, returnDocument: 'after' }
  )
}

// The fields that are safe to send to the browser. Fields are picked one by one,
// so hidden test cases (and the reference solution) can never slip through by accident.
export function toPublicProblem(problem) {
  return {
    id: problem.id,
    title: problem.title,
    difficulty: problem.difficulty,
    topic: problem.topic ?? null,
    description: problem.description,
    inputFormat: problem.inputFormat,
    outputFormat: problem.outputFormat,
    examples: problem.examples.map((e) => ({ input: e.input, output: e.output, explanation: e.explanation })),
    starterCode: problem.starterCode,
  }
}
