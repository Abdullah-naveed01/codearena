import { env } from '../../config/env.js'

/*
  A small client for the Google Gemini REST API (no SDK needed).
  generateJson(prompt, schema) asks Gemini for an answer in JSON that follows `schema`
  ("structured output") and returns { data, model, seconds }.
  Docs: https://ai.google.dev/gemini-api/docs/structured-output

  Speed: "thinking" is set low (it makes the answer slower). If a model is overloaded (503) or its
  free quota is used up (429), the next model in env.GEMINI_MODELS is asked straight away.
*/

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models'
const REQUEST_TIMEOUT_MS = 120_000
const THINKING_BUDGET_TOKENS = { low: 1024, high: 8192 } // Gemini 2.x models: thinking is limited by a token budget
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// retryable: whether asking again might work (a timeout or a server error),
// as opposed to a problem that will not go away (no API key, key refused, unknown model)
export class GeminiError extends Error {
  constructor(message, { retryable = false, status = null, busy = false } = {}) {
    super(message)
    this.name = 'GeminiError'
    this.retryable = retryable
    this.status = status
    this.busy = busy // every model was overloaded or over its rate limit: wait a little before retrying
  }
}

export function isGeminiConfigured() {
  return Boolean(env.GEMINI_API_KEY) && env.GEMINI_API_KEY !== 'your-gemini-api-key'
}

// Gemini 2.x models take a thinking budget in tokens; Gemini 3 and later take a thinking level.
// thinking: 'low' (fast) or 'high' (AI code reviews, which have to trace code by hand)
function thinkingConfig(model, thinking) {
  return model.startsWith('gemini-2.') ? { thinkingBudget: THINKING_BUDGET_TOKENS[thinking] } : { thinkingLevel: thinking }
}

// One request to one model. Returns the parsed JSON answer.
async function askModel(model, prompt, schema, thinking = 'low') {
  let response
  try {
    response = await fetch(`${API_URL}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: schema,
          temperature: 1, // some variety, so "Regenerate" gives a different problem
          thinkingConfig: thinkingConfig(model, thinking),
        },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (err) {
    const message =
      err.name === 'TimeoutError' ? `Gemini (${model}) took longer than ${REQUEST_TIMEOUT_MS / 1000} s` : `Cannot reach Gemini (${err.message})`
    throw new GeminiError(message, { retryable: true })
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    // 400 bad request / invalid key, 403 no permission, 404 unknown model: asking again will not help.
    // 429 quota used up / 5xx overloaded: another model may still work.
    const reason = (data.error?.message ?? response.statusText).split('\n')[0].slice(0, 200)
    const error = new GeminiError(`Gemini (${model}) error ${response.status}: ${reason}`, {
      retryable: response.status >= 500,
      status: response.status,
    })
    if (response.status === 429) {
      error.retryAfterSeconds = retryDelaySeconds(data)
      error.daily = /per ?day/i.test(data.error?.message ?? '') // the daily quota, not the per-minute one
    }
    throw error
  }

  // The answer text, without the model's "thinking" parts
  const candidate = data.candidates?.[0]
  const text = (candidate?.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.text ?? '')
    .join('')
  if (!text) {
    const why = candidate?.finishReason ?? data.promptFeedback?.blockReason ?? 'no reason given'
    throw new GeminiError(`Gemini (${model}) returned an empty answer (${why})`, { retryable: true })
  }
  try {
    return JSON.parse(text)
  } catch {
    throw new GeminiError(`Gemini (${model}) returned invalid JSON (the answer may have been cut off)`, { retryable: true })
  }
}

// Google says how long to wait after a 429 (e.g. "retryDelay": "64802s")
function retryDelaySeconds(data) {
  const info = (data.error?.details ?? []).find((d) => d['@type']?.endsWith('RetryInfo'))
  return info ? parseFloat(info.retryDelay) || null : null
}

// Models whose daily free quota is used up: model name -> time when they may be asked again.
// Free keys get about 20 requests per model per day, so this avoids wasting calls (and time) on them.
const dailyQuotaUsedUntil = new Map()

// Whether the AI can be asked at all right now: a key is set and some model still has daily quota left.
// The ready pool checks this so it never spends requests that are sure to fail.
export function geminiQuotaLeft() {
  return isGeminiConfigured() && env.GEMINI_MODELS.some((m) => !(dailyQuotaUsedUntil.get(m) > Date.now()))
}

/*
  options:
    thinking: 'low' (default, fast) or 'high'
    waitForMainMs: when the MAIN model is only briefly busy (503 overloaded, or its per-minute limit),
      wait this long and ask it once more before moving on to the fallback models. Used by AI code
      reviews: the lite models are much weaker at tracing code.
  Returns { data, model, seconds, fallback } (fallback: true when a fallback model answered).
*/
export async function generateJson(prompt, schema, { thinking = 'low', waitForMainMs = 0 } = {}) {
  if (!isGeminiConfigured()) {
    throw new GeminiError('GEMINI_API_KEY is not set in server/.env')
  }
  const models = env.GEMINI_MODELS.filter((m) => !(dailyQuotaUsedUntil.get(m) > Date.now()))
  if (models.length === 0) {
    throw new GeminiError('every Gemini model has used up its daily free quota (see GEMINI_FALLBACK_MODEL in .env.example)')
  }
  const mainModel = env.GEMINI_MODELS[0]

  let lastError
  let mainRetried = false
  for (let i = 0; i < models.length; i++) {
    const model = models[i]
    const started = Date.now()
    try {
      const data = await askModel(model, prompt, schema, thinking)
      return { data, model, seconds: (Date.now() - started) / 1000, fallback: model !== mainModel }
    } catch (err) {
      lastError = err
      if (err.status !== 429 && err.status !== 503) throw err // only overload / quota moves on to the next model
      if (model === mainModel && !err.daily && waitForMainMs > 0 && !mainRetried) {
        mainRetried = true
        console.warn(`${err.message}; asking it once more in ${waitForMainMs / 1000} s`)
        await sleep(waitForMainMs)
        i -= 1 // the same model again
      } else if (err.daily) {
        dailyQuotaUsedUntil.set(model, Date.now() + (err.retryAfterSeconds ?? 3600) * 1000)
        console.warn(`Gemini (${model}) has used up its daily free quota: skipping it until it resets`)
      } else {
        console.warn(`${err.message}; trying the next model`)
      }
    }
  }
  // Every model is overloaded or over its per-minute limit: worth trying again a little later.
  // If every model is out of its DAILY quota, waiting a few seconds will not help.
  const allDaily = models.every((m) => dailyQuotaUsedUntil.get(m) > Date.now())
  throw new GeminiError(`every Gemini model is busy or out of quota (${lastError.message})`, {
    retryable: !allDaily,
    busy: !allDaily,
  })
}
