import { SAMPLE_PROBLEM } from './sampleProblem.js'

// The problem for a room. Every battle uses the sample problem until the
// AI problem generator (M4) gives each room its own.
export function getProblemForRoom() {
  return SAMPLE_PROBLEM
}

// The fields that are safe to send to the browser. Fields are picked one by one,
// so hidden test cases can never slip through by accident.
export function toPublicProblem(problem) {
  return {
    id: problem.id,
    title: problem.title,
    difficulty: problem.difficulty,
    description: problem.description,
    inputFormat: problem.inputFormat,
    outputFormat: problem.outputFormat,
    examples: problem.examples,
    starterCode: problem.starterCode,
  }
}
