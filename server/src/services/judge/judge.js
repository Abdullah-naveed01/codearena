// The code runner: Judge0 (default) or the local runner (JUDGE_MODE=local, development only).
// runner.js picks one; both have the same runTests() inputs and result shape.
// options.onProgress({ stage, seconds, backend }) reports waiting progress ("In queue... 12 s").
import { runTests } from './runner.js'

// Limits for every run
export const LIMITS = {
  timeLimitSeconds: 2, // per test
  memoryLimitMb: 256,
}

export const VERDICTS = {
  ACCEPTED: 'accepted',
  WRONG_ANSWER: 'wrong_answer',
  TIME_LIMIT: 'time_limit_exceeded',
  RUNTIME_ERROR: 'runtime_error',
  COMPILE_ERROR: 'compile_error',
}

const MAX_SHOWN_OUTPUT = 4000 // characters of output / errors sent back to the player

// Ignore differences the player should not be punished for:
// Windows line endings, spaces at the end of a line, and blank lines at the end.
export function normalizeOutput(text) {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trimEnd()
}

// The verdict for one test, plus a short explanation for errors.
// run.status comes from the code runner: 'ok', 'time_limit' or 'runtime_error'.
export function judgeTest(run, expectedOutput) {
  if (run.status === 'time_limit') {
    return { verdict: VERDICTS.TIME_LIMIT, message: `Took longer than ${LIMITS.timeLimitSeconds} seconds` }
  }
  if (run.status === 'runtime_error') {
    return { verdict: VERDICTS.RUNTIME_ERROR, message: run.message }
  }
  if (normalizeOutput(run.stdout) === normalizeOutput(expectedOutput)) {
    return { verdict: VERDICTS.ACCEPTED, message: null }
  }
  return { verdict: VERDICTS.WRONG_ANSWER, message: 'Output does not match the expected output' }
}

/*
  Run a program on some inputs, with the same limits as players' code, and return the raw results
  (no verdicts). Used by the AI problem generator to run its reference solution and starter code.
*/
export function runProgram(language, code, inputs) {
  return runTests(language, code, inputs, LIMITS)
}

function shorten(text) {
  return text.length > MAX_SHOWN_OUTPUT ? `${text.slice(0, MAX_SHOWN_OUTPUT)}\n... (output cut off)` : text
}

/*
  "Run": run the code on the visible examples and show everything.
  Returns { compileError } or { examples: [{ input, expectedOutput, output, stderr, verdict, message, timeMs }] }
*/
export async function runExamples(problem, language, code, options = {}) {
  const result = await runTests(language, code, problem.examples.map((e) => e.input), LIMITS, options)
  if (result.compileError !== null) {
    return { compileError: shorten(result.compileError) }
  }
  return {
    examples: problem.examples.map((example, i) => {
      const run = result.tests[i]
      return {
        input: example.input,
        expectedOutput: example.output,
        output: shorten(run.stdout),
        stderr: shorten(run.stderr),
        timeMs: run.timeMs,
        ...judgeTest(run, example.output),
      }
    }),
  }
}

/*
  "Submit": run the code on the examples and every hidden test, then give one verdict.
  The verdict is Accepted if every test passes, otherwise the verdict of the first failed test.
  Details are only shown for a failed example. For a hidden test the player only learns
  its number and the verdict, so hidden tests (inputs, outputs, error text) never leak.
*/
export async function judgeSubmission(problem, language, code, options = {}) {
  const tests = [
    ...problem.examples.map((e) => ({ input: e.input, output: e.output, hidden: false })),
    ...problem.hiddenTests.map((t) => ({ input: t.input, output: t.output, hidden: true })),
  ]
  const total = tests.length

  const result = await runTests(language, code, tests.map((t) => t.input), LIMITS, options)
  if (result.compileError !== null) {
    return {
      verdict: VERDICTS.COMPILE_ERROR,
      passed: 0,
      total,
      compileError: shorten(result.compileError),
    }
  }

  const outcomes = tests.map((test, i) => judgeTest(result.tests[i], test.output))
  const passed = outcomes.filter((o) => o.verdict === VERDICTS.ACCEPTED).length
  const maxTimeMs = Math.max(...result.tests.map((t) => t.timeMs))
  const failedIndex = outcomes.findIndex((o) => o.verdict !== VERDICTS.ACCEPTED)

  if (failedIndex === -1) {
    return { verdict: VERDICTS.ACCEPTED, passed, total, maxTimeMs }
  }

  const failed = tests[failedIndex]
  const run = result.tests[failedIndex]
  return {
    verdict: outcomes[failedIndex].verdict,
    passed,
    total,
    maxTimeMs,
    failedTest: {
      number: failedIndex + 1,
      hidden: failed.hidden,
      message: outcomes[failedIndex].message,
      // Only examples are already public, so only they come with details
      ...(!failed.hidden && {
        input: failed.input,
        expectedOutput: failed.output,
        output: shorten(run.stdout),
        stderr: shorten(run.stderr),
      }),
    },
  }
}
