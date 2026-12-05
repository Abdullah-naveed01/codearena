import Problem from '../../models/Problem.js'
import { LIMITS, VERDICTS, judgeTest } from '../judge/judge.js'
import { runTests } from '../judge/runner.js'

/*
  Evidence for an AI code review (M9). SERVER ONLY: what this returns goes into the AI prompt as
  private context and must never be sent to the browser.

  gatherReviewEvidence({ problem, language, code, verdict }) -> {
    reference: { language, code } | null   the stored reference solution
    samples: [{ input, expected, output, stderr, verdict }] | null   the player's code on the examples
    compileError: string | null
    failingTest: { input, expected, output, verdict } | null   smallest failing hidden test (Wrong Answer only)
    largeOnly: true when every small hidden test passed, so only large ones fail
  }

  The player's code is run again (same runner and limits as a Submit) because a Submission does not
  store its outputs. For a Wrong Answer the small hidden tests run too, so the AI can see one real
  failing case. Large hidden tests are skipped: they would not fit in a prompt anyway.
  If the runner fails, the review is still written, just without this evidence.
*/

const MAX_HIDDEN_INPUT = 2000 // characters: larger hidden tests are not re-run for the review
const RUN_TIMEOUT_MS = 90_000 // the review queue should not wait longer than this for the judge
const MAX_SHOWN = 600 // characters of each input / output put in the prompt

const cut = (text) => {
  const value = String(text ?? '')
  return value.length > MAX_SHOWN ? `${value.slice(0, MAX_SHOWN)}\n... (cut)` : value
}

async function loadReference(problemId) {
  try {
    const doc = await Problem.findById(problemId).select('+referenceSolution').lean()
    return doc?.referenceSolution?.code ? doc.referenceSolution : null
  } catch {
    return null // e.g. an old sample problem id that is not an ObjectId
  }
}

export async function gatherReviewEvidence({ problem, language, code, verdict }) {
  const evidence = { reference: await loadReference(problem.id), samples: null, compileError: null, failingTest: null, largeOnly: false }

  const examples = problem.examples ?? []
  const smallHidden =
    verdict === VERDICTS.WRONG_ANSWER
      ? (problem.hiddenTests ?? [])
          .filter((t) => t.input.length <= MAX_HIDDEN_INPUT)
          .sort((a, b) => a.input.length - b.input.length) // smallest first
      : []
  const inputs = [...examples.map((e) => e.input), ...smallHidden.map((t) => t.input)]
  if (!inputs.length) return evidence

  let result
  try {
    result = await runTests(language, code, inputs, LIMITS, { signal: AbortSignal.timeout(RUN_TIMEOUT_MS) })
  } catch (err) {
    console.warn(`[review] could not re-run the code for evidence: ${err.message}`)
    return evidence
  }
  if (result.compileError !== null) {
    evidence.compileError = cut(result.compileError)
    return evidence
  }

  evidence.samples = examples.map((example, i) => {
    const run = result.tests[i]
    return {
      input: cut(example.input),
      expected: cut(example.output),
      output: cut(run.stdout),
      stderr: cut(run.stderr),
      verdict: judgeTest(run, example.output).verdict,
    }
  })

  // The first failing small hidden test is the smallest one (they are sorted by size)
  const failedIndex = smallHidden.findIndex((t, i) => judgeTest(result.tests[examples.length + i], t.output).verdict !== VERDICTS.ACCEPTED)
  if (failedIndex !== -1) {
    const test = smallHidden[failedIndex]
    const run = result.tests[examples.length + failedIndex]
    evidence.failingTest = {
      input: test.input,
      expected: test.output,
      output: run.stdout,
      verdict: judgeTest(run, test.output).verdict,
    }
  } else if (smallHidden.length) {
    evidence.largeOnly = true
  }
  return evidence
}
