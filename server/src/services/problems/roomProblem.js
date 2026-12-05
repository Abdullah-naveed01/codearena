import Room from '../../models/Room.js'
import { generateProblem } from '../ai/problemGenerator.js'
import { holdRefill, takeFromPool } from './problemPool.js'
import { pickBankProblem, problemsSeenBy } from './problemBank.js'
import { warmProblemCache } from '../../problems/index.js'

/*
  Choosing a room's problem (M4), fast.

  The room setting problemSource decides where it comes from:
    'bank' (default)  a saved problem from the problem bank: a few milliseconds.
    'ai'              a new AI problem: from the ready pool if one is waiting (instant); otherwise the AI
                      writes one now. If it is not done within AI_WAIT_MS (20 s), a saved problem is shown
                      with a notice; the AI keeps working in the background and its problem goes into the
                      ready pool, so the next Regenerate (or the next room) gets it at once.
  Problems that a player in the room met in the last 30 days (battle or practice) are not picked.

  The choice starts as soon as the room is created (prepareRoomProblem), so it is usually ready by the
  time the host clicks Start Battle. It is saved in the room: previewProblem, previewOrigin ('ai'/'bank'),
  previewNotice (why a saved problem was used instead of the AI) and previewSeen.
  Every step is logged with its time: pool hit/miss, Gemini, Judge0, bank pick, the whole preview.
*/

export const AI_WAIT_MS = 20_000
export const AI_BUSY_NOTICE = 'AI is still busy - using a saved problem. Click Regenerate to try the AI again.'
const SEEN_NOTICE = 'A player in this room has already seen the first problem, so another saved problem was picked.'

const aiJobs = new Map() // room code -> { promise, startedAt }: the AI writing a problem for that room
const preparing = new Map() // room code -> promise: the problem being chosen when the room was created

const log = (code, text) => console.log(`[problem] room ${code}: ${text}`)
const since = (start) => `${Date.now() - start} ms`
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const playerIds = (room) => room.players.map((p) => p._id ?? p)
const settingsOf = (room) => ({ topic: room.settings.topic, difficulty: room.settings.difficulty })

// The AI writing a problem for this room (one at a time per room). The problem is saved into the
// ready pool; the room then claims it with takeFromPool. If nobody claims it, it waits there.
function startAiJob(room, createdBy) {
  if (!aiJobs.has(room.code)) {
    const { topic, difficulty } = room.settings
    const promise = generateProblem({ topic, difficulty, createdBy, inPool: true, fallback: false, label: `room ${room.code}` })
      .catch((err) => ({ problemId: null, failReason: err.message }))
      .finally(() => aiJobs.delete(room.code))
    holdRefill(promise)
    aiJobs.set(room.code, { promise, startedAt: Date.now() })
  }
  return aiJobs.get(room.code)
}

async function fromBank(room, { avoid = [], notice = null } = {}) {
  const started = Date.now()
  const { topic, difficulty } = room.settings
  const picked = await pickBankProblem({ topic, difficulty, avoid })
  const how = { topic: 'same topic', difficulty: 'same difficulty', seen: 'every match was seen already', sample: 'the built-in sample' }
  log(room.code, `saved problem "${picked.title}" from the bank (${how[picked.matched]}) in ${since(started)}`)
  return { problemId: picked._id, origin: 'bank', notice }
}

/*
  A new AI problem: ready pool first, then the AI with a time limit, then the bank.
  waitFrom: when the 20 s start counting (default: when the AI started on this room's problem).
*/
async function fromAi(room, { createdBy, avoid, waitFrom = null }) {
  const started = Date.now()
  // 1. The ready pool (skipped when this room's own AI problem is already on its way)
  if (!aiJobs.has(room.code)) {
    const hit = await takeFromPool(settingsOf(room))
    if (hit) {
      log(room.code, `pool hit: "${hit.title}" (${room.settings.difficulty} / ${hit.topic}) in ${since(started)}`)
      return { problemId: hit._id, origin: 'ai', notice: null }
    }
    log(room.code, `pool miss (${room.settings.difficulty} / ${room.settings.topic}) in ${since(started)}: asking the AI`)
  }

  // 2. The AI, for at most AI_WAIT_MS
  const job = startAiJob(room, createdBy)
  const deadline = (waitFrom ?? job.startedAt) + AI_WAIT_MS
  const result = await Promise.race([job.promise, sleep(Math.max(0, deadline - Date.now())).then(() => null)])
  if (result?.problemId) {
    const claimed = (await takeFromPool({ problemId: result.problemId })) ?? (await takeFromPool(settingsOf(room)))
    if (claimed) {
      log(room.code, `AI problem "${claimed.title}" ready after ${((Date.now() - job.startedAt) / 1000).toFixed(1)} s`)
      return { problemId: claimed._id, origin: 'ai', notice: null }
    }
  }

  // 3. A saved problem
  if (result) {
    log(room.code, `the AI failed (${result.failReason}): using a saved problem`)
    const reason = result.failReason ? ` (${result.failReason})` : ''
    return fromBank(room, { avoid, notice: `The AI could not make a valid problem${reason}, so a saved problem was picked instead.` })
  }
  log(room.code, `the AI is not done after ${AI_WAIT_MS / 1000} s: using a saved problem (the AI keeps going; its problem goes to the pool)`)
  return fromBank(room, { avoid, notice: AI_BUSY_NOTICE })
}

async function saveChoice(room, choice, previewSeen) {
  await Room.updateOne(
    { _id: room._id, status: 'waiting' }, // a late result must never change a battle that has started
    { previewProblem: choice.problemId, previewOrigin: choice.origin, previewNotice: choice.notice, previewSeen }
  )
}

// Called when a room is created: starts choosing its problem in the background
export function prepareRoomProblem(room, createdBy) {
  if (!preparing.has(room.code)) {
    const started = Date.now()
    const job = (async () => {
      const choice = room.settings.problemSource === 'ai' ? await fromAi(room, { createdBy, avoid: [] }) : await fromBank(room)
      await saveChoice(room, choice, false)
      log(room.code, `problem ready ${since(started)} after the room was created`)
      warmProblemCache(choice.problemId) // load its hidden tests now, not when the battle starts
      return choice
    })().finally(() => preparing.delete(room.code))
    preparing.set(room.code, job)
  }
  return preparing.get(room.code)
}

/*
  The problem for the host's preview. Returns { problemId, origin, notice }.
  - regenerate: false  the room's problem (waits for prepareRoomProblem if it is still running). If the
                       AI was too slow but has finished since, and the host has not seen the saved
                       stand-in yet, the AI problem replaces it. If a player in the room has already met
                       a saved problem, another one is picked.
  - regenerate: true   source 'ai': a new AI problem (pool, or AI for at most 20 s from now);
                       source 'bank': another saved problem.
*/
export async function chooseRoomProblem(room, { regenerate = false, source = 'ai', createdBy }) {
  const started = Date.now()
  const waiting = preparing.get(room.code)
  if (waiting) await waiting.catch(() => {})
  const [fresh, seen] = await Promise.all([Room.findById(room._id), problemsSeenBy(playerIds(room))])
  const current = fresh.previewProblem?.toString()
  const avoid = [...seen, ...(current ? [current] : [])]

  let choice
  if (regenerate) {
    choice = source === 'bank' ? await fromBank(room, { avoid }) : await fromAi(room, { createdBy, avoid, waitFrom: Date.now() })
  } else if (!current) {
    choice = room.settings.problemSource === 'ai' ? await fromAi(room, { createdBy, avoid }) : await fromBank(room, { avoid })
  } else {
    choice = { problemId: fresh.previewProblem, origin: fresh.previewOrigin ?? (fresh.previewNotice ? 'bank' : 'ai'), notice: fresh.previewNotice }
    const stoodIn = room.settings.problemSource === 'ai' && choice.origin === 'bank' && !fresh.previewSeen
    const late = stoodIn ? await takeFromPool(settingsOf(room)) : null
    if (late) {
      log(room.code, `the AI problem "${late.title}" is ready now: it replaces the saved stand-in`)
      choice = { problemId: late._id, origin: 'ai', notice: null }
    } else if (seen.has(current)) {
      log(room.code, 'a player has already seen this problem: picking another')
      choice = await fromBank(room, { avoid, notice: SEEN_NOTICE })
    }
  }

  // Nothing to save when the host is simply shown the same problem again
  const changed = choice.problemId.toString() !== current
  if (changed || !fresh.previewSeen) await saveChoice(room, choice, true)
  log(room.code, `preview ${regenerate ? `(regenerate, ${source}) ` : ''}answered in ${since(started)}`)
  return choice
}
