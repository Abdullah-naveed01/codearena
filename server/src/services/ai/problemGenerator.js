import Problem from '../../models/Problem.js'
import { pickBankProblem } from '../problems/problemBank.js'
import { normalizeOutput, runProgram } from '../judge/judge.js'
import { GeminiError, generateJson } from './gemini.js'

/*
  AI Problem Generator (M4).

  generateProblem({ topic, difficulty }) makes a new problem in 4 steps:
    1. Ask Gemini for a problem as JSON: statement, 2 examples, hidden test INPUTS,
       a reference solution (Python) and starter code for each language.
    2. Check the JSON: every field present, the right types and sizes, enough distinct tests.
    3. Run the reference solution on Judge0 (sandboxed) for the examples and every hidden test.
       Its outputs become the expected outputs, so we do not trust outputs the AI typed itself.
       The examples' outputs must match what the AI wrote: if they do not, the reference
       solution or the examples are wrong, and the problem is rejected.
       The starter code must run in every language; if it does not, a simple template replaces it.
    4. Save the problem in the problems collection.
  If any step fails it tries again (up to MAX_TRIES). A rejected problem is sent back to the AI with the
  reason, to be repaired (usually a wrong example output).
  If every try fails, it falls back to a problem already saved in the database (or, with fallback: false,
  returns no problem: rooms and the ready pool decide for themselves what to do then).
*/

export const MAX_TRIES = 3
const LANGUAGES = ['javascript', 'python', 'cpp']
const REFERENCE_LANGUAGE = 'python'

const EXAMPLE_COUNT = 2
const MIN_HIDDEN_TESTS = 10
const MAX_HIDDEN_TESTS = 16 // + 2 examples = 18 runs: one Judge0 batch (max 20)
const MAX_INPUT_LENGTH = 5000 // characters per test input
const MAX_OUTPUT_LENGTH = 5000
const MAX_CODE_LENGTH = 20_000
const BUSY_WAIT_MS = 10_000 // wait before the next try when every Gemini model is busy
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const DIFFICULTY_GUIDE = {
  easy: 'one loop, counting or basic math (10-15 minutes)',
  medium: 'one standard technique: sorting, hashing, two pointers, prefix sums, stack, binary search, BFS/DFS or simple DP (20-30 minutes)',
  hard: 'a clever insight or advanced technique: DP, graphs, greedy, binary search on the answer (30-45 minutes)',
}

// The JSON shape Gemini must answer with (Gemini "structured output" schema).
// The reference solution comes BEFORE the examples: the model writes the solution first, then works out
// the example outputs, so they agree with it more often.
const text = (description) => ({ type: 'STRING', description })
const FIELD_ORDER = ['title', 'description', 'inputFormat', 'outputFormat', 'referenceSolution', 'examples', 'testInputs', 'starterCode']
export const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: text('At most 60 characters'),
    description: { type: 'ARRAY', items: { type: 'STRING' }, description: '1-3 short plain-text paragraphs' },
    inputFormat: text('Exact input format with limits'),
    outputFormat: text('Exact output format'),
    referenceSolution: text('Correct Python 3 program: reads stdin, prints the answer'),
    examples: {
      type: 'ARRAY',
      description: 'Exactly 2',
      items: {
        type: 'OBJECT',
        properties: { input: text('stdin'), output: text('exact output'), explanation: text('one sentence') },
        required: ['input', 'output', 'explanation'],
      },
    },
    testInputs: { type: 'ARRAY', items: { type: 'STRING' }, description: '12 hidden test inputs (stdin only)' },
    starterCode: {
      type: 'OBJECT',
      properties: { javascript: text('Node.js'), python: text('Python 3'), cpp: text('C++17') },
      required: LANGUAGES,
    },
  },
  required: FIELD_ORDER,
  propertyOrdering: FIELD_ORDER,
}

/*
  Kept short on purpose: a shorter prompt and a shorter answer make Gemini faster.
  rejected: why the previous try failed. When it includes the previous answer, the AI is asked to
  repair that problem (usually one wrong example output) instead of writing a new one from scratch.
*/
export function buildPrompt({ topic, difficulty, avoidTitles, rejected }) {
  const lines = [
    'Write an original problem for a timed programming contest between students.',
    `Topic: ${topic === 'Any' ? 'any classic algorithms topic' : topic}. Difficulty: ${difficulty}, ${DIFFICULTY_GUIDE[difficulty]}`,
    '',
    'Rules:',
    '- Read stdin, print to stdout. Exactly one correct output per input (no "any valid answer", no floats).',
    '- Plain text, no Markdown or LaTeX. State every limit in inputFormat.',
    '- referenceSolution: correct, efficient Python 3 (standard library only). Write it first.',
    '- examples: exactly 2, with small inputs. Get each output by tracing the reference solution step by step;',
    '  the explanation shows that calculation briefly.',
    '- testInputs: 12 inputs, each under 300 characters, all different, not the examples. Include edge cases',
    '  (smallest input, equal values, zeros/negatives if allowed).',
    '- starterCode (javascript reading require("fs").readFileSync(0, "utf8"), python, cpp): short program that',
    '  reads the input, calls an empty solve function (comment "Write your solution here", placeholder return)',
    '  and prints its result. Must run without errors. Do not solve the problem.',
  ]
  if (avoidTitles.length) {
    lines.push('', `Do not repeat these recent problems: ${avoidTitles.join('; ')}.`)
  }
  if (rejected?.answer) {
    lines.push(
      '',
      `Your previous answer (below) was rejected because ${rejected.reason}.`,
      'Repair it: find out whether the example or the reference solution is wrong, fix it, and return the whole',
      'corrected problem.',
      JSON.stringify(rejected.answer)
    )
  } else if (rejected) {
    lines.push('', `Your previous answer was rejected because ${rejected.reason}. Avoid that mistake.`)
  }
  return lines.join('\n')
}

// A problem that failed validation. The message is shown to the AI on the next try.
export class ProblemRejected extends Error {}

const isText = (value) => typeof value === 'string' && value.trim().length > 0
// Inputs as Judge0 will get them: Unix line endings, no trailing spaces or blank lines
const cleanInput = (value) => normalizeOutput(value).replace(/^\n+/, '')

/*
  Step 2: check the AI's JSON and return a cleaned-up draft.
  Throws ProblemRejected with a short reason when something is missing or wrong.
  maxInputLength: the AI's tests are kept small; the hand-written seed problems (npm run problems:seed)
  pass a bigger limit for their large tests, which make slow O(n^2) solutions run out of time.
*/
export function checkGeneratedProblem(raw, { maxInputLength = MAX_INPUT_LENGTH } = {}) {
  if (!raw || typeof raw !== 'object') throw new ProblemRejected('the answer is not a JSON object')

  for (const field of ['title', 'inputFormat', 'outputFormat', 'referenceSolution']) {
    if (!isText(raw[field])) throw new ProblemRejected(`"${field}" is missing or empty`)
  }
  const title = raw.title.trim()
  if (title.length > 80) throw new ProblemRejected('the title is longer than 80 characters')

  const description = (Array.isArray(raw.description) ? raw.description : [raw.description]).filter(isText)
  if (description.length === 0) throw new ProblemRejected('"description" is missing or empty')

  if (!Array.isArray(raw.examples) || raw.examples.length < EXAMPLE_COUNT) {
    throw new ProblemRejected(`there must be ${EXAMPLE_COUNT} examples`)
  }
  const examples = raw.examples.slice(0, EXAMPLE_COUNT).map((e, i) => {
    if (!isText(e?.input) || !isText(e?.output)) {
      throw new ProblemRejected(`example ${i + 1} needs an input and an output`)
    }
    return { input: cleanInput(e.input), output: normalizeOutput(e.output), explanation: isText(e.explanation) ? e.explanation.trim() : '' }
  })
  if (examples[0].input === examples[1].input) throw new ProblemRejected('the two examples are the same')

  if (!Array.isArray(raw.testInputs)) throw new ProblemRejected('"testInputs" must be a list')
  // Duplicates and copies of the examples do not count
  const seen = new Set(examples.map((e) => e.input))
  const testInputs = []
  for (const input of raw.testInputs) {
    if (!isText(input)) continue
    const cleaned = cleanInput(input)
    if (cleaned.length > maxInputLength) throw new ProblemRejected(`a test input is longer than ${maxInputLength} characters`)
    if (seen.has(cleaned)) continue
    seen.add(cleaned)
    testInputs.push(cleaned)
  }
  if (testInputs.length < MIN_HIDDEN_TESTS) {
    throw new ProblemRejected(`only ${testInputs.length} different hidden test inputs, at least ${MIN_HIDDEN_TESTS} are needed`)
  }

  const starterCode = {}
  for (const language of LANGUAGES) {
    const code = raw.starterCode?.[language]
    if (!isText(code)) throw new ProblemRejected(`starter code for ${language} is missing`)
    if (code.length > MAX_CODE_LENGTH) throw new ProblemRejected(`starter code for ${language} is too long`)
    starterCode[language] = code.replace(/\r\n/g, '\n').trimEnd() + '\n'
  }
  if (raw.referenceSolution.length > MAX_CODE_LENGTH) throw new ProblemRejected('the reference solution is too long')

  return {
    title,
    description: description.map((p) => p.trim()),
    inputFormat: raw.inputFormat.trim(),
    outputFormat: raw.outputFormat.trim(),
    examples,
    testInputs: testInputs.slice(0, MAX_HIDDEN_TESTS),
    referenceSolution: raw.referenceSolution.replace(/\r\n/g, '\n'),
    starterCode,
  }
}

// Used when the AI's starter code for a language does not compile or crashes. These always run.
const DEFAULT_STARTER_CODE = {
  javascript: `const lines = require('fs').readFileSync(0, 'utf8').trim().split('\\n')

function solve(lines) {
  // Write your solution here
  return ''
}

console.log(solve(lines))
`,
  python: `import sys


def solve(lines):
    # Write your solution here
    return ''


lines = sys.stdin.read().strip().split('\\n')
print(solve(lines))
`,
  cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    // Read the input with cin, then print the answer with cout
    // Write your solution here
    return 0;
}
`,
}

const shortText = (value, max = 300) => (value.length > max ? `${value.slice(0, max)}...` : value)

/*
  Step 3: run the reference solution on Judge0 and build the hidden tests from its outputs.
  Also checks that the starter code runs in every language. Returns [{ input, output }].
  The reference solution and the 3 starter programs are sent to Judge0 at the same time (faster).
*/
export async function buildHiddenTests(draft) {
  const inputs = [...draft.examples.map((e) => e.input), ...draft.testInputs]
  const [result, starterRuns] = await Promise.all([
    runProgram(REFERENCE_LANGUAGE, draft.referenceSolution, inputs),
    // The starter code must run (its output does not matter: the player has not written anything yet)
    Promise.all(LANGUAGES.map((language) => runProgram(language, draft.starterCode[language], [draft.examples[0].input]))),
  ])
  if (result.compileError !== null) {
    throw new ProblemRejected(`the reference solution does not compile: ${shortText(result.compileError)}`)
  }

  const outputs = result.tests.map((run, i) => {
    const which = i < EXAMPLE_COUNT ? `example ${i + 1}` : `hidden test ${i - EXAMPLE_COUNT + 1}`
    if (run.status === 'time_limit') throw new ProblemRejected(`the reference solution is too slow on ${which}`)
    if (run.status !== 'ok') {
      throw new ProblemRejected(`the reference solution crashed on ${which}: ${shortText(run.stderr || run.message || '')}`)
    }
    const output = normalizeOutput(run.stdout)
    if (!output) throw new ProblemRejected(`the reference solution printed nothing for ${which}`)
    if (output.length > MAX_OUTPUT_LENGTH) throw new ProblemRejected(`the output for ${which} is too long`)
    return output
  })

  // The examples were written by the AI: they must agree with the reference solution
  draft.examples.forEach((example, i) => {
    if (outputs[i] !== example.output) {
      throw new ProblemRejected(
        `for example ${i + 1} the reference solution prints "${shortText(outputs[i], 100)}" but the example says "${shortText(example.output, 100)}"`
      )
    }
  })

  const hiddenTests = draft.testInputs.map((input, i) => ({ input, output: outputs[EXAMPLE_COUNT + i] }))
  if (new Set(hiddenTests.map((t) => t.output)).size < 2) {
    throw new ProblemRejected('every hidden test has the same answer, so the tests cannot tell solutions apart')
  }

  // Broken starter code is not worth throwing a good problem away: use a simple template instead
  starterRuns.forEach((run, i) => {
    const language = LANGUAGES[i]
    if (run.compileError !== null || run.tests[0].status !== 'ok') {
      console.warn(`  the AI's ${language} starter code does not run: using the default template`)
      draft.starterCode[language] = DEFAULT_STARTER_CODE[language]
    }
  })

  return hiddenTests
}

// One full try: ask the AI, check, run, save. Returns the saved Problem document.
// Logs how long the AI (Gemini) and the Judge0 check took. label: who asked, e.g. "room ABC123".
async function tryOnce({ topic, difficulty, createdBy, avoidTitles, rejected, tryNumber, inPool, label }) {
  const ai = await generateJson(buildPrompt({ topic, difficulty, avoidTitles, rejected }), RESPONSE_SCHEMA)
  console.log(`  [${label}] try ${tryNumber}: Gemini (${ai.model}) answered in ${ai.seconds.toFixed(1)} s`)

  let draft, hiddenTests
  const judgeStarted = Date.now()
  try {
    draft = checkGeneratedProblem(ai.data)
    hiddenTests = await buildHiddenTests(draft)
  } catch (err) {
    if (err instanceof ProblemRejected) err.answer = ai.data // so the next try can repair it
    throw err
  }
  console.log(`  [${label}] try ${tryNumber}: checked on Judge0 in ${((Date.now() - judgeStarted) / 1000).toFixed(1)} s`)

  return Problem.create({
    title: draft.title,
    difficulty,
    topic,
    description: draft.description,
    inputFormat: draft.inputFormat,
    outputFormat: draft.outputFormat,
    examples: draft.examples,
    hiddenTests,
    referenceSolution: { language: REFERENCE_LANGUAGE, code: draft.referenceSolution },
    starterCode: draft.starterCode,
    source: 'ai',
    aiModel: ai.model,
    createdBy,
    inPool,
  })
}

/*
  Make a new AI problem. Never throws because of the AI: if it fails MAX_TRIES times
  (or cannot work at all, e.g. no API key), a saved problem is used instead.
  Returns { problemId, generated, tries, failReason, seconds }.
  Options:
    inPool: save the new problem in the ready pool (services/problems/problemPool.js)
    fallback: false = return problemId null when the AI fails, instead of picking a saved problem
    label: shown in the logs, so it is clear who asked (a room, the pool, the command line)
*/
export async function generateProblem({
  topic = 'Any',
  difficulty = 'medium',
  createdBy = null,
  inPool = false,
  fallback = true,
  label = 'generator',
}) {
  const started = Date.now()
  // Recent titles for this topic and difficulty, so "Regenerate" does not repeat itself
  const recent = await Problem.find({ source: 'ai', topic, difficulty }).sort({ createdAt: -1 }).limit(10).select('title')
  const avoidTitles = recent.map((p) => p.title)

  let rejected = null // { reason, answer }: why the last try failed
  let tries = 0
  while (tries < MAX_TRIES) {
    tries++
    const tryStarted = Date.now()
    const tookSeconds = () => ((Date.now() - tryStarted) / 1000).toFixed(1)
    try {
      const problem = await tryOnce({ topic, difficulty, createdBy, avoidTitles, rejected, tryNumber: tries, inPool, label })
      const seconds = (Date.now() - started) / 1000
      console.log(`  [${label}] AI problem "${problem.title}" generated (try ${tries}, ${seconds.toFixed(1)} s in total)`)
      return { problemId: problem._id, generated: true, tries, failReason: null, seconds }
    } catch (err) {
      console.warn(`  [${label}] AI problem, try ${tries} failed after ${tookSeconds()} s: ${err.message}`)
      rejected = { reason: err.message, answer: err.answer ?? null }
      // Only a bad problem or a temporary Gemini error is worth another try. A missing or refused
      // API key or a Judge0 outage will fail again the same way.
      const worthRetrying = err instanceof ProblemRejected || (err instanceof GeminiError && err.retryable)
      if (!worthRetrying) break
      // Every model was busy or over its per-minute limit: give it a moment
      if (err.busy && tries < MAX_TRIES) await sleep(BUSY_WAIT_MS)
    }
  }

  const seconds = (Date.now() - started) / 1000
  const failReason = rejected?.reason ?? null
  if (!fallback) return { problemId: null, generated: false, tries, failReason, seconds }
  const saved = await pickBankProblem({ topic, difficulty })
  return { problemId: saved._id, generated: false, tries, failReason, seconds }
}
