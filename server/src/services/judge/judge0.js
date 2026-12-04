import { env } from '../../config/env.js'
import AppError from '../../utils/AppError.js'

/*
  Code runner backed by the Judge0 API (https://judge0.com).
  Everything that is specific to Judge0 lives in this file. To run code somewhere else
  later (e.g. our own Docker containers), write another file that exports the same
  runTests() function and import that one in judge.js instead.

  runTests(language, code, inputs, limits) runs `code` once per input and returns:
    {
      compileError: string | null,   // set when the code did not compile (nothing was run)
      tests: [{ status, stdout, stderr, timeMs, message }]   // one per input, same order
    }
  status is one of:
    'ok'            the program finished normally (the caller compares the output)
    'time_limit'    it ran longer than the time limit
    'runtime_error' it crashed or exited with an error (message says why)

  Judge0 runs the code in its own sandbox (no network, time and memory limits),
  so untrusted code never runs on our server.
*/

// Judge0 language ids (full list: GET <JUDGE0_URL>/languages)
const LANGUAGE_IDS = {
  javascript: 102, // JavaScript (Node.js 22.08.0)
  python: 109, // Python (3.13.2)
  cpp: 105, // C++ (GCC 14.1.0)
}

// Judge0 status ids (GET <JUDGE0_URL>/statuses)
const STATUS = {
  IN_QUEUE: 1,
  PROCESSING: 2,
  ACCEPTED: 3, // ran without errors (we compare the output ourselves)
  WRONG_ANSWER: 4, // not used: we never send expected outputs to Judge0
  TIME_LIMIT: 5,
  COMPILE_ERROR: 6,
  // 7-12 are runtime errors, 13-14 are problems on Judge0's side
}

const RUNTIME_ERROR_MESSAGES = {
  7: 'Segmentation fault: the program accessed invalid memory (SIGSEGV)',
  8: 'The program wrote too much output (SIGXFSZ)',
  9: 'Arithmetic error, e.g. division by zero (SIGFPE)',
  10: 'The program aborted (SIGABRT)',
  11: 'The program exited with an error', // NZEC: non-zero exit code
  12: 'The program crashed (it may have used too much memory)',
}

const MAX_BATCH_SIZE = 20 // Judge0 accepts at most 20 submissions per batch request
// Problems with large tests (n = 10^5) have megabytes of input. One huge request can take longer
// than the request timeout to upload, so a batch also stops at about this much stdin (base64).
const MAX_BATCH_BYTES = 1_000_000
const REQUEST_TIMEOUT_MS = 20_000
const EXTRA_TIMEOUT_MS_PER_MB = 15_000 // more time to upload a big request
const FIRST_POLL_DELAY_MS = 1500
const POLL_INTERVAL_MS = 1000
const MAX_WAIT_MS = 60_000

// Judge0 counts the time to start Node.js / Python as part of the program's time.
// On Judge0's servers that alone is about 1.5 s (measured), even for print(1). So each
// program gets this much extra on top of the time limit, for start-up.
const STARTUP_ALLOWANCE_SECONDS = 2

const toBase64 = (text) => Buffer.from(text, 'utf8').toString('base64')
const fromBase64 = (text) => (text ? Buffer.from(text, 'base64').toString('utf8') : '')
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Request headers. RapidAPI uses its own key headers; a self-hosted Judge0 uses X-Auth-Token.
function headers() {
  const baseUrl = env.JUDGE0_URL
  const result = { 'Content-Type': 'application/json' }
  const host = new URL(baseUrl).host
  if (host.endsWith('rapidapi.com')) {
    if (!env.JUDGE0_API_KEY) {
      throw new AppError(503, 'The code judge is not set up: add JUDGE0_API_KEY to server/.env')
    }
    result['X-RapidAPI-Key'] = env.JUDGE0_API_KEY
    result['X-RapidAPI-Host'] = host
  } else if (env.JUDGE0_API_KEY) {
    result['X-Auth-Token'] = env.JUDGE0_API_KEY
  }
  return result
}

// One call to the Judge0 API, with clear errors for the usual problems
async function judge0Request(method, path, body) {
  const baseUrl = env.JUDGE0_URL.replace(/\/+$/, '')
  const json = body && JSON.stringify(body)
  const timeout = REQUEST_TIMEOUT_MS + Math.round(((json?.length ?? 0) / 1_000_000) * EXTRA_TIMEOUT_MS_PER_MB)
  let res
  try {
    res = await fetch(baseUrl + path, {
      method,
      headers: headers(),
      body: json,
      signal: AbortSignal.timeout(timeout),
    })
  } catch (err) {
    if (err instanceof AppError) throw err
    console.error('Judge0 request failed:', err.message)
    throw new AppError(503, 'Could not reach the code judge (Judge0). Please try again.')
  }

  if (res.status === 401 || res.status === 403) {
    throw new AppError(503, 'Judge0 refused the API key: check JUDGE0_API_KEY in server/.env')
  }
  if (res.status === 429) {
    throw new AppError(503, 'The code judge has reached its usage limit (Judge0 quota). Please try again later.')
  }
  if (!res.ok) {
    console.error(`Judge0 ${method} ${path} -> ${res.status}:`, await res.text().catch(() => ''))
    throw new AppError(502, 'The code judge (Judge0) returned an error. Please try again.')
  }
  return res.json()
}

// Send up to 20 runs in one request and wait until all of them have finished
async function runBatch(languageId, code, inputs, limits) {
  const submissions = inputs.map((input) => ({
    language_id: languageId,
    source_code: toBase64(code),
    stdin: toBase64(input),
    cpu_time_limit: limits.timeLimitSeconds + STARTUP_ALLOWANCE_SECONDS,
    // Real (clock) time: more room, since a busy Judge0 server can run programs slower
    wall_time_limit: 2 * (limits.timeLimitSeconds + STARTUP_ALLOWANCE_SECONDS),
    memory_limit: limits.memoryLimitMb * 1024, // Judge0 counts memory in KB
  }))
  const created = await judge0Request('POST', '/submissions/batch?base64_encoded=true', { submissions })
  const tokens = created.map((c) => c.token)
  if (tokens.some((t) => !t)) {
    console.error('Judge0 rejected a submission:', JSON.stringify(created))
    throw new AppError(502, 'The code judge (Judge0) rejected the submission')
  }

  // Judge0 runs the code in the background: ask for the results until none are still waiting
  const fields = 'status,stdout,stderr,compile_output,message,time,exit_code'
  const started = Date.now()
  await sleep(FIRST_POLL_DELAY_MS)
  for (;;) {
    const { submissions: results } = await judge0Request(
      'GET',
      `/submissions/batch?tokens=${tokens.join(',')}&base64_encoded=true&fields=${fields}`
    )
    const pending = results.some((r) => r.status.id === STATUS.IN_QUEUE || r.status.id === STATUS.PROCESSING)
    if (!pending) return results
    if (Date.now() - started > MAX_WAIT_MS) {
      throw new AppError(504, 'The code judge took too long to respond. Please try again.')
    }
    await sleep(POLL_INTERVAL_MS)
  }
}

// Turn one Judge0 result into our { status, stdout, stderr, timeMs, message } shape
function toTestResult(r) {
  const base = {
    stdout: fromBase64(r.stdout),
    stderr: fromBase64(r.stderr),
    timeMs: r.time ? Math.round(Number(r.time) * 1000) : 0,
  }
  const id = r.status.id
  if (id === STATUS.ACCEPTED || id === STATUS.WRONG_ANSWER) return { ...base, status: 'ok', message: null }
  if (id === STATUS.TIME_LIMIT) return { ...base, status: 'time_limit', message: null }
  if (id >= 7 && id <= 12) {
    let message = RUNTIME_ERROR_MESSAGES[id]
    if (id === 11 && r.exit_code === 137) {
      message = 'The program was killed, probably for using too much memory' // 137 = killed (SIGKILL)
    } else if (id === 11 && r.exit_code != null) {
      message += ` (exit code ${r.exit_code})`
    }
    return { ...base, status: 'runtime_error', message }
  }
  // 13 Internal Error, 14 Exec Format Error, or anything unknown: a problem on Judge0's side
  console.error('Judge0 internal error:', r.status, fromBase64(r.message))
  throw new AppError(502, 'The code judge (Judge0) had an internal error. Please try again.')
}

export async function runTests(language, code, inputs, limits) {
  const languageId = LANGUAGE_IDS[language]
  if (!languageId) throw new AppError(400, `Unsupported language: ${language}`)

  // Split into batches of at most 20 tests and about 1 MB of input (usually just one batch),
  // run them at the same time, and put the results back in test order
  const batches = []
  let current = []
  let currentBytes = 0
  for (const input of inputs) {
    const bytes = Math.ceil(Buffer.byteLength(input, 'utf8') / 3) * 4 // size once base64-encoded
    if (current.length === MAX_BATCH_SIZE || (current.length > 0 && currentBytes + bytes > MAX_BATCH_BYTES)) {
      batches.push(current)
      current = []
      currentBytes = 0
    }
    current.push(input)
    currentBytes += bytes
  }
  if (current.length) batches.push(current)
  const results = (await Promise.all(batches.map((batch) => runBatch(languageId, code, batch, limits)))).flat()

  // A compile error is the same for every test, so report it once
  const compileFailure = results.find((r) => r.status.id === STATUS.COMPILE_ERROR)
  if (compileFailure) {
    return { compileError: fromBase64(compileFailure.compile_output).trim(), tests: [] }
  }
  return { compileError: null, tests: results.map(toTestResult) }
}
