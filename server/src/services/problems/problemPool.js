import Problem from '../../models/Problem.js'
import Room, { DIFFICULTIES } from '../../models/Room.js'
import { env } from '../../config/env.js'
import { generateProblem } from '../ai/problemGenerator.js'
import { geminiQuotaLeft } from '../ai/gemini.js'
import { sameTopic } from './problemBank.js'

/*
  Ready pool: AI problems written and checked on Judge0 in advance, so a room that asks for a new AI
  problem gets one at once instead of waiting 30-70 s for Gemini and Judge0.

  - A pool problem is a normal Problem with inPool: true. Nobody has seen it: it is hidden from Practice.
  - A room takes one with takeFromPool() (one atomic update, so two rooms never get the same one).
    From then on it is a normal saved problem and never goes back into the pool, so a pool problem is
    only ever new to the players who get it.
  - Target: env.PROBLEM_POOL_SIZE (2) problems per difficulty, for the topic "Any" and for the
    env.PROBLEM_POOL_TOPICS (2) topics used most in rooms in the last 30 days.
  - Refilling is slow on purpose, to stay inside the free Gemini quota (about 20 requests per model per
    day): at most one new problem every PROBLEM_POOL_REFILL_MINUTES, at most PROBLEM_POOL_DAILY_CALLS
    Gemini requests a day, nothing while every model's daily quota is used up, and nothing while a host
    is waiting for a room's AI problem (the host comes first).
*/

const MINUTE = 60 * 1000
const FIRST_REFILL_DELAY_MS = 60 * 1000 // let the server start up first
const QUOTA_WAIT_MS = 30 * MINUTE // the daily quota is used up: look again later
const HOST_WAITING_DELAY_MS = 30 * 1000 // a room is generating: try again shortly
const FAILED_SLOT_COOLDOWN_MS = 30 * MINUTE // a topic the AI just failed on is left alone for a while
const TOPIC_WINDOW_DAYS = 30
const MIN_ROOMS_FOR_TOPIC = 3 // a topic gets pool slots once at least this many rooms used it lately

const log = (text) => console.log(`[pool] ${text}`)

/*
  Take a problem out of the pool. Returns { _id, title, topic } or null when none is ready.
  - with problemId: exactly that problem (a room claiming the problem it generated itself)
  - otherwise: the oldest pool problem with this difficulty and topic; a room with the topic "Any"
    prefers "Any" problems but takes any topic
*/
export async function takeFromPool({ topic = 'Any', difficulty, problemId = null }) {
  const take = (filter) =>
    Problem.findOneAndUpdate(
      { ...filter, inPool: true },
      { inPool: false },
      { sort: { createdAt: 1 }, projection: { _id: 1, title: 1, topic: 1 } }
    ).lean()

  if (problemId) return take({ _id: problemId })
  return (await take({ difficulty, topic: sameTopic(topic) })) ?? (topic === 'Any' ? await take({ difficulty }) : null)
}

// "Any" plus the topics hosts picked most often lately (case ignored; the most common spelling is kept).
// A topic needs MIN_ROOMS_FOR_TOPIC rooms, so a one-off topic does not take Gemini requests.
async function poolTopics() {
  if (env.PROBLEM_POOL_TOPICS === 0) return ['Any']
  const since = new Date(Date.now() - TOPIC_WINDOW_DAYS * 24 * 60 * MINUTE)
  const rows = await Room.aggregate([
    { $match: { createdAt: { $gte: since }, 'settings.topic': { $nin: ['Any', '', null] } } },
    { $group: { _id: { key: { $toLower: '$settings.topic' }, name: '$settings.topic' }, rooms: { $sum: 1 } } },
    { $sort: { rooms: -1 } },
    { $group: { _id: '$_id.key', name: { $first: '$_id.name' }, rooms: { $sum: '$rooms' } } },
    { $match: { rooms: { $gte: MIN_ROOMS_FOR_TOPIC } } },
    { $sort: { rooms: -1, _id: 1 } },
    { $limit: env.PROBLEM_POOL_TOPICS },
  ])
  return ['Any', ...rows.map((r) => r.name)]
}

/*
  What the pool holds now, slot by slot: [{ topic, difficulty, ready, target }], in refill priority
  order ("Any" first, medium first: the default room settings).
*/
export async function poolStatus() {
  const topics = await poolTopics()
  const counts = await Problem.aggregate([
    { $match: { inPool: true } },
    { $group: { _id: { topic: { $toLower: '$topic' }, difficulty: '$difficulty' }, ready: { $sum: 1 } } },
  ])
  const ready = (topic, difficulty) =>
    counts.find((c) => c._id.topic === topic.toLowerCase() && c._id.difficulty === difficulty)?.ready ?? 0
  const difficulties = ['medium', ...DIFFICULTIES.filter((d) => d !== 'medium')]
  return topics.flatMap((topic) =>
    difficulties.map((difficulty) => ({ topic, difficulty, ready: ready(topic, difficulty), target: env.PROBLEM_POOL_SIZE }))
  )
}

// ---- Refilling ----

let timer = null
let refilling = false
const hostJobs = new Set() // rooms waiting for the AI right now (see holdRefill)
const slotCooldown = new Map() // "topic|difficulty" -> time it may be tried again
const today = { day: null, calls: 0 } // Gemini requests the pool made today

// A room is generating its own AI problem: the pool waits until it is done, so the host is not slowed
// down by the pool's requests (Gemini's per-minute limit is shared)
export function holdRefill(promise) {
  hostJobs.add(promise)
  promise.finally(() => hostJobs.delete(promise))
}

function callsToday() {
  const day = new Date().toDateString()
  if (today.day !== day) Object.assign(today, { day, calls: 0 })
  return today.calls
}

/*
  One refill step: makes at most one new problem, for the emptiest slot.
  Returns how long to wait before the next step (ms).
*/
export async function refillOnce() {
  const interval = env.PROBLEM_POOL_REFILL_MINUTES * MINUTE
  if (!geminiQuotaLeft()) {
    log('skipped: no Gemini key, or every model has used up its daily quota')
    return QUOTA_WAIT_MS
  }
  if (callsToday() >= env.PROBLEM_POOL_DAILY_CALLS) {
    log(`skipped: the pool used its ${env.PROBLEM_POOL_DAILY_CALLS} Gemini requests for today`)
    return QUOTA_WAIT_MS
  }
  if (hostJobs.size > 0) return HOST_WAITING_DELAY_MS

  const slots = await poolStatus()
  const open = slots.filter((s) => s.ready < s.target && !(slotCooldown.get(`${s.topic}|${s.difficulty}`) > Date.now()))
  if (open.length === 0) return interval // full
  // The emptiest slot first; on a tie, the priority order of poolStatus()
  const slot = open.reduce((best, s) => (s.ready < best.ready ? s : best))
  const total = slots.reduce((sum, s) => sum + s.ready, 0)
  const target = slots.reduce((sum, s) => sum + s.target, 0)
  log(`refilling ${slot.difficulty} / ${slot.topic} (${slot.ready}/${slot.target}); pool ${total}/${target}`)

  const result = await generateProblem({
    topic: slot.topic,
    difficulty: slot.difficulty,
    inPool: true,
    fallback: false,
    label: `pool ${slot.difficulty}/${slot.topic}`,
  })
  today.calls += result.tries
  if (result.problemId) {
    log(`added a ${slot.difficulty} / ${slot.topic} problem in ${result.seconds.toFixed(1)} s; pool ${total + 1}/${target}`)
  } else {
    log(`could not add a ${slot.difficulty} / ${slot.topic} problem (${result.failReason}); trying other slots first`)
    slotCooldown.set(`${slot.topic}|${slot.difficulty}`, Date.now() + FAILED_SLOT_COOLDOWN_MS)
  }
  return interval
}

function schedule(ms) {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    if (refilling) return
    refilling = true
    let next = env.PROBLEM_POOL_REFILL_MINUTES * MINUTE
    try {
      next = await refillOnce()
    } catch (err) {
      console.error('[pool] refill failed:', err.message)
    } finally {
      refilling = false
      schedule(next)
    }
  }, ms)
  timer.unref() // never keeps the process alive on its own
}

// Called once when the server starts. PROBLEM_POOL_SIZE=0 turns refilling off.
export function startPoolRefiller() {
  if (env.PROBLEM_POOL_SIZE === 0) {
    log('refilling is off (PROBLEM_POOL_SIZE=0)')
    return
  }
  log(
    `keeps ${env.PROBLEM_POOL_SIZE} per difficulty for "Any" + ${env.PROBLEM_POOL_TOPICS} top topics; ` +
      `one new problem at most every ${env.PROBLEM_POOL_REFILL_MINUTES} min, ${env.PROBLEM_POOL_DAILY_CALLS} Gemini requests a day`
  )
  schedule(FIRST_REFILL_DELAY_MS)
}
