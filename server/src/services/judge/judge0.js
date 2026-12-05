import { env } from '../../config/env.js'
import AppError from '../../utils/AppError.js'

/*
  Code runner backed by the Judge0 API (https://judge0.com).
  Everything that is specific to Judge0 lives in this file. runner.js picks this file or the local
  runner (localRunner.js); both export the same runTests() function.

  runTests(language, code, inputs, limits, { onProgress }) runs `code` once per input and returns:
    {
      compileError: string | null,   // set when the code did not compile (nothing was run)
      tests: [{ status, stdout, stderr, timeMs, message }]   // one per input, same order
    }
  status is one of:
    'ok'            the program finished normally (the caller compares the output)
    'time_limit'    it ran longer than the time limit
    'runtime_error' it crashed or exited with an error (message says why)
  onProgress({ stage, seconds, backend }) is called while waiting, so the player sees
  "In queue... 12 s" instead of a frozen screen. stage: 'sending' | 'queue' | 'running' | 'retrying'.
  signal (an AbortSignal): cancels the run; it stops polling and throws judgeCancelled().

  Reliability:
  - Backends: JUDGE0_URL, then JUDGE0_FALLBACK_URL (optional), each with its own key.
  - One try waits at most JUDGE_MAX_WAIT_SECONDS (120 s) for its results.
  - Every batch gets at least one automatic retry: try number i uses backend i (wrapping round), so with a
    fallback the retry goes to the fallback, and without one it goes to the same Judge0 again.
    A retry on the SAME backend after a timeout keeps waiting for the submissions it already sent
    (they keep their place in Judge0's queue) instead of sending them again.
  - Each answer is logged: which backend, how long in the queue, how long in total.
  A judge failure is thrown as an AppError with judgeFailure = true (the battle gives the attempt back).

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
  INTERNAL_ERROR: 13,
  EXEC_FORMAT_ERROR: 14,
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
const FIRST_POLL_DELAY_MS = 1000
// Poll every second at first, then less often (fewer requests while a slow queue is waiting:
// RapidAPI counts every request against the daily quota)
const pollDelay = (waitedMs) => (waitedMs < 10_000 ? 1000 : waitedMs < 30_000 ? 2000 : 3000)
const MIN_TRIES = 2 // the first try + one automatic retry

// Judge0 counts the time to start Node.js / Python as part of the program's time.
// On Judge0's servers that alone is about 1.5 s (measured), even for print(1). So each
// program gets this much extra on top of the time limit, for start-up.
const STARTUP_ALLOWANCE_SECONDS = 2

const toBase64 = (text) => Buffer.from(text, 'utf8').toString('base64')
const fromBase64 = (text) => (text ? Buffer.from(text, 'base64').toString('utf8') : '')
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const seconds = (ms) => (ms / 1000).toFixed(1)

// A failure of the judge itself (not of the player's code): worth a retry / the next backend
function judgeFailure(status, message, extra = {}) {
  return Object.assign(new AppError(status, message), { judgeFailure: true }, extra)
}

// The run was cancelled (options.signal), e.g. the battle ended before the judge answered
export function judgeCancelled() {
  return judgeFailure(503, 'Not judged: the judge did not answer in time', { cancelled: true })
}

// The Judge0 servers to use, in order: [{ name, url, key }]
export function judge0Backends() {
  const list = [{ name: 'main', url: env.JUDGE0_URL, key: env.JUDGE0_API_KEY }]
  if (env.JUDGE0_FALLBACK_URL) list.push({ name: 'backup', url: env.JUDGE0_FALLBACK_URL, key: env.JUDGE0_FALLBACK_API_KEY })
  return list.map((b) => ({ ...b, url: b.url.replace(/\/+$/, ''), host: new URL(b.url).host }))
}

// Request headers. RapidAPI uses its own key headers; any other Judge0 gets the key as X-Auth-Token.
function headers(backend) {
  const result = { 'Content-Type': 'application/json' }
  if (backend.host.endsWith('rapidapi.com')) {
    if (!backend.key) {
      throw judgeFailure(503, `The code judge is not set up: add the API key for ${backend.host} to server/.env`)
    }
    result['X-RapidAPI-Key'] = backend.key
    result['X-RapidAPI-Host'] = backend.host
  } else if (backend.key) {
    result['X-Auth-Token'] = backend.key
  }
  return result
}

// One call to one Judge0 backend, with clear errors for the usual problems
async function judge0Request(backend, method, path, body) {
  const json = body && JSON.stringify(body)
  const timeout = REQUEST_TIMEOUT_MS + Math.round(((json?.length ?? 0) / 1_000_000) * EXTRA_TIMEOUT_MS_PER_MB)
  let res
  try {
    res = await fetch(backend.url + path, {
      method,
      headers: headers(backend),
      body: json,
      signal: AbortSignal.timeout(timeout),
    })
  } catch (err) {
    if (err instanceof AppError) throw err
    throw judgeFailure(503, 'Could not reach the code judge (Judge0). Please try again.', { reason: `cannot reach ${backend.host} (${err.message})` })
  }

  if (res.status === 401 || res.status === 403) {
    throw judgeFailure(503, 'The code judge refused the API key: check JUDGE0_API_KEY in server/.env', { reason: `${backend.host} refused the key (${res.status})` })
  }
  if (res.status === 429) {
    throw judgeFailure(503, 'The code judge has reached its usage limit (Judge0 quota). Please try again later.', { reason: `${backend.host} quota used up (429)` })
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw judgeFailure(502, 'The code judge (Judge0) returned an error. Please try again.', { reason: `${backend.host} ${method} ${path.split('?')[0]} -> ${res.status} ${text.slice(0, 200)}` })
  }
  return res.json()
}

/*
  One try on one backend: send up to 20 runs in one request (unless `tokens` from an earlier try on the
  same backend are given) and wait until all of them have finished, at most JUDGE_MAX_WAIT_SECONDS.
  Returns { results, queueMs }.
*/
async function runBatchOnce(backend, languageId, code, inputs, limits, report, job, tokens = null) {
  if (job.signal?.aborted) throw judgeCancelled()
  if (!tokens) {
    const submissions = inputs.map((input) => ({
      language_id: languageId,
      source_code: toBase64(code),
      stdin: toBase64(input),
      cpu_time_limit: limits.timeLimitSeconds + STARTUP_ALLOWANCE_SECONDS,
      // Real (clock) time: more room, since a busy Judge0 server can run programs slower
      wall_time_limit: 2 * (limits.timeLimitSeconds + STARTUP_ALLOWANCE_SECONDS),
      memory_limit: limits.memoryLimitMb * 1024, // Judge0 counts memory in KB
    }))
    report('sending', backend)
    const created = await judge0Request(backend, 'POST', '/submissions/batch?base64_encoded=true', { submissions })
    tokens = created.map((c) => c.token)
    if (tokens.some((t) => !t)) {
      throw judgeFailure(502, 'The code judge (Judge0) rejected the submission', { reason: `${backend.host} rejected: ${JSON.stringify(created).slice(0, 200)}` })
    }
  }

  // Judge0 runs the code in the background: ask for the results until none are still waiting
  const fields = 'status,stdout,stderr,compile_output,message,time,exit_code'
  const started = Date.now()
  const maxWaitMs = env.JUDGE_MAX_WAIT_SECONDS * 1000
  let queueMs = null // until the first test left the queue
  await sleep(FIRST_POLL_DELAY_MS)
  for (;;) {
    // Cancelled, or another batch of the same run failed for good: stop asking
    if (job.signal?.aborted) throw judgeCancelled()
    if (job.failed) throw Object.assign(new AppError(503, 'Another part of this run failed'), { cancelled: true })
    const { submissions: results } = await judge0Request(
      backend,
      'GET',
      `/submissions/batch?tokens=${tokens.join(',')}&base64_encoded=true&fields=${fields}`
    )
    const queued = results.every((r) => r.status.id === STATUS.IN_QUEUE)
    if (!queued && queueMs === null) queueMs = Date.now() - started
    const pending = results.some((r) => r.status.id === STATUS.IN_QUEUE || r.status.id === STATUS.PROCESSING)
    if (!pending) {
      const broken = results.find((r) => r.status.id === STATUS.INTERNAL_ERROR || r.status.id === STATUS.EXEC_FORMAT_ERROR)
      if (broken) {
        throw judgeFailure(502, 'The code judge (Judge0) had an internal error. Please try again.', {
          reason: `${backend.host} internal error: ${broken.status.description} ${fromBase64(broken.message).slice(0, 200)}`,
        })
      }
      return { results, queueMs: queueMs ?? Date.now() - started }
    }
    const waited = Date.now() - started
    if (waited > maxWaitMs) {
      throw judgeFailure(504, 'The code judge took too long to respond. Please try again.', {
        reason: `${backend.host} still ${queued ? 'queued' : 'running'} after ${seconds(waited)} s`,
        tokens, // a retry on the same backend keeps waiting for these
      })
    }
    report(queued ? 'queue' : 'running', backend)
    await sleep(pollDelay(waited))
  }
}

// One batch with retry / failover (see the comment at the top)
// job: shared by the batches of one run ({ failed }), so the others stop when one fails for good
async function runBatch(languageId, code, inputs, limits, report, job) {
  const backends = judge0Backends()
  const tries = Math.max(MIN_TRIES, backends.length)
  let previous = null // { backend, err } of the try that failed
  for (let attempt = 0; attempt < tries; attempt++) {
    const backend = backends[attempt % backends.length]
    if (previous) report('retrying', backend)
    // Same backend after a timeout: keep waiting for the submissions already in its queue
    const tokens = previous?.backend === backend ? previous.err.tokens ?? null : null
    const started = Date.now()
    try {
      const { results, queueMs } = await runBatchOnce(backend, languageId, code, inputs, limits, report, job, tokens)
      console.log(
        `[judge] judge0 ${backend.name} (${backend.host}) answered ${inputs.length} test(s) in ${seconds(Date.now() - started)} s` +
          ` (queue ${seconds(queueMs)} s)${attempt > 0 ? `, try ${attempt + 1}` : ''}`
      )
      return results
    } catch (err) {
      if (err.cancelled || !err.judgeFailure) {
        job.failed = true
        throw err
      }
      const last = attempt === tries - 1
      const next = backends[(attempt + 1) % backends.length]
      console.warn(
        `[judge] judge0 ${backend.name} (${backend.host}) failed after ${seconds(Date.now() - started)} s: ${err.reason ?? err.message}` +
          (last ? '; giving up' : next === backend ? '; trying it once more' : `; trying ${next.name} (${next.host})`)
      )
      previous = { backend, err }
    }
  }
  job.failed = true
  throw previous.err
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
  // Anything unknown: a problem on Judge0's side
  console.error('Judge0 unknown status:', r.status, fromBase64(r.message))
  throw judgeFailure(502, 'The code judge (Judge0) had an internal error. Please try again.')
}

export async function runTests(language, code, inputs, limits, { onProgress, signal } = {}) {
  const languageId = LANGUAGE_IDS[language]
  if (!languageId) throw new AppError(400, `Unsupported language: ${language}`)

  // Progress for the player: seconds since judging started, and which judge is working on it
  const jobStarted = Date.now()
  const report = (stage, backend) =>
    onProgress?.({ stage, seconds: Math.round((Date.now() - jobStarted) / 1000), backend: backend.name })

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
  const job = { failed: false, signal } // signal: AbortSignal that cancels the whole run
  const results = (await Promise.all(batches.map((batch) => runBatch(languageId, code, batch, limits, report, job)))).flat()

  // A compile error is the same for every test, so report it once
  const compileFailure = results.find((r) => r.status.id === STATUS.COMPILE_ERROR)
  if (compileFailure) {
    return { compileError: fromBase64(compileFailure.compile_output).trim(), tests: [] }
  }
  return { compileError: null, tests: results.map(toTestResult) }
}
