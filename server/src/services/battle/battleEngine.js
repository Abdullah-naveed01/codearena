import Battle from '../../models/Battle.js'
import Room from '../../models/Room.js'
import Submission from '../../models/Submission.js'
import User from '../../models/User.js'
import AppError from '../../utils/AppError.js'
import { getProblemForRoom } from '../../problems/index.js'
import { judgeSubmission } from '../judge/judge.js'
import { getOnlineIds, lobbyChannel } from '../../sockets/lobby.js'
import { calculateRatingChanges, rankPlayers, STARTING_RATING } from './scoring.js'
import { checkBattlePlagiarism, checkMissedBattles } from '../anticheat/plagiarismCheck.js'
import { queueBattleReviews, resumeReviews } from '../ai/reviewQueue.js'

/*
  The battle engine (M7). The server owns the clock:
  - startedAt / endsAt are saved in MongoDB, so a page refresh (or a server restart) never resets the timer.
  - A server-side timer ends the battle at endsAt + a short grace period. Then the engine waits for
    submissions still being judged, auto-submits every player's latest code, ranks the players,
    updates their ELO ratings, saves everything and tells everyone to open the results page.
  - Every 15 seconds the remaining time is re-sent to all players, so every timer stays in sync.

  Socket.io events sent to the room channel (room:<CODE>):
    battle:update { battle }                  leaderboard / player status / battle status changed
    battle:timer  { code, endsAt, serverTime } periodic clock sync (and when the host ends early)
    battle:ended  { code }                    results are ready
  This server runs as one process, so the timers and "being judged" lists are kept in memory.
*/

// Submissions sent up to this long after endsAt still count (network delay at the last second).
// Players' editors also send their latest code when the timer hits zero; this gives it time to arrive.
export const GRACE_PERIOD_MS = 3000
const TIMER_SYNC_INTERVAL_MS = 15_000
const AUTO_SUBMITS_AT_ONCE = 3 // do not send every player's code to Judge0 at the same moment

let io = null
const endTimers = new Map() // room code -> { timeout, endsAt }
const activeJobs = new Map() // room code -> Map(userId -> promise of a submission being judged)
const finishing = new Set() // room codes whose battle is being finished right now

export function initBattleEngine(socketServer) {
  io = socketServer
  setInterval(syncTimers, TIMER_SYNC_INTERVAL_MS).unref()
}

/* ---------- What players see ---------- */

// Has this player finished? (solved it, or used every Submit attempt)
export function isDone(participant, maxAttempts) {
  return participant.bestVerdict === 'accepted' || participant.submissions >= maxAttempts
}

function playerStatus(participant, isJudging, maxAttempts) {
  if (isJudging) return 'judging'
  if (participant.bestVerdict === 'accepted') return 'accepted'
  if (participant.submissions >= maxAttempts) return 'out_of_attempts'
  if (participant.submissions > 0) return 'submitted'
  return 'coding'
}

// The shape sent to the browser. Fields are picked one by one: players' code (draft) is never included.
export function toPublicBattle(battle, onlineIds = new Set()) {
  const judging = activeJobs.get(battle.code) ?? new Map()
  const startedAt = battle.startedAt.getTime()
  const ranked = rankPlayers(battle.participants.map((p) => p.toObject()))

  return {
    code: battle.code,
    hostId: battle.host.toString(),
    status: battle.status,
    problem: battle.problem,
    totalTests: battle.totalTests,
    maxAttempts: battle.maxAttempts,
    startedAt: battle.startedAt,
    endsAt: battle.endsAt,
    endedAt: battle.endedAt,
    endReason: battle.endReason,
    serverTime: new Date(), // lets each browser correct for its own clock being off
    leaderboard: ranked.map((p) => {
      const id = p.user.toString()
      return {
        userId: id,
        name: p.name,
        rank: p.rank,
        passed: p.bestPassed,
        total: battle.totalTests,
        bestVerdict: p.bestVerdict,
        // Time from the start of the battle to the best submission (none while 0 tests pass)
        timeTakenMs: p.bestPassed > 0 ? p.bestAt.getTime() - startedAt : null,
        attempts: p.submissions, // Submit attempts used
        status: playerStatus(p, judging.has(id), battle.maxAttempts),
        online: onlineIds.has(id),
        ratingBefore: p.ratingBefore,
        ratingAfter: p.ratingAfter,
        ratingChange: p.ratingChange,
      }
    }),
  }
}

// Load a battle without the players' code (it can be large and is never sent anywhere)
export function findBattle(filter) {
  return Battle.findOne(filter).select('-participants.draft')
}

// Send the latest battle state to everyone in the room
export async function emitBattleUpdate(code) {
  const battle = await findBattle({ code })
  if (!battle) return
  const onlineIds = await getOnlineIds(io, code)
  io.to(lobbyChannel(code)).emit('battle:update', { battle: toPublicBattle(battle, onlineIds) })
}

function emitBattleUpdateLater(code) {
  emitBattleUpdate(code).catch((err) => console.error('battle:update failed', err))
}

/* ---------- The clock ---------- */

function scheduleFinish(code, endsAt) {
  clearTimeout(endTimers.get(code)?.timeout)
  const delay = Math.max(0, new Date(endsAt).getTime() + GRACE_PERIOD_MS - Date.now())
  const timeout = setTimeout(() => {
    finishBattle(code).catch((err) => console.error(`Could not finish battle ${code}:`, err))
  }, delay)
  endTimers.set(code, { timeout, endsAt: new Date(endsAt) })
}

function syncTimers() {
  const serverTime = new Date()
  for (const [code, { endsAt }] of endTimers) {
    io.to(lobbyChannel(code)).emit('battle:timer', { code, endsAt, serverTime })
  }
}

/* ---------- Starting and ending ---------- */

// Called when the host starts the battle. room: populated with players.
export async function createBattle(room) {
  const problem = await getProblemForRoom(room)
  const battle = await Battle.create({
    room: room._id,
    code: room.code,
    host: room.host._id,
    problem: { id: problem.id, title: problem.title },
    totalTests: problem.examples.length + problem.hiddenTests.length,
    maxAttempts: room.settings.maxAttempts ?? 3,
    startedAt: room.startedAt,
    endsAt: room.endsAt,
    participants: room.players.map((p) => ({ user: p._id, name: p.name })),
  })
  scheduleFinish(battle.code, battle.endsAt)
  return battle
}

// The host ends the battle now. Players get the same grace period as when time runs out.
export async function endBattleEarly(code) {
  const now = new Date()
  const battle = await Battle.findOneAndUpdate(
    { code, status: 'live', endsAt: { $gt: now } },
    { endsAt: now, endReason: 'host_ended' },
    { returnDocument: 'after' } // return the updated document
  )
  if (!battle) throw new AppError(400, 'This battle is already ending')
  await Room.updateOne({ code }, { endsAt: now })

  scheduleFinish(code, now)
  io.to(lobbyChannel(code)).emit('battle:timer', { code, endsAt: now, serverTime: now })
  await emitBattleUpdate(code)
}

/*
  Every player has solved the problem or used all their attempts: nobody can submit anymore,
  so end the battle right away (no grace period needed). Called after every judged submission
  and after a kick.
*/
export async function endIfEveryoneDone(code) {
  const battle = await findBattle({ code, status: 'live' })
  if (!battle || battle.participants.length === 0) return
  if (!battle.participants.every((p) => isDone(p, battle.maxAttempts))) return

  const now = new Date()
  const updated = await Battle.updateOne(
    { _id: battle._id, status: 'live', endsAt: { $gt: now } },
    { endsAt: now, endReason: 'all_finished' }
  )
  if (updated.modifiedCount !== 1) return // time already ran out: the timer ends it
  await Room.updateOne({ code }, { endsAt: now })
  io.to(lobbyChannel(code)).emit('battle:timer', { code, endsAt: now, serverTime: now })
  console.log(`Battle ${code}: every player has finished`)
  await finishBattle(code)
}

/*
  Ends a battle: runs once, when the timer fires (or when every player has finished).
  1. Mark it "finishing" (no more submissions; players see "judging final submissions").
  2. Wait for submissions that are still being judged.
  3. Auto-submit each player's latest code.
  4. Rank the players, update ratings, save the results.
  5. Close the room and send everyone to the results page.
*/
export async function finishBattle(code) {
  if (finishing.has(code)) return
  finishing.add(code)
  try {
    clearTimeout(endTimers.get(code)?.timeout)
    endTimers.delete(code)

    const battle = await Battle.findOneAndUpdate(
      { code, status: { $in: ['live', 'finishing'] } },
      { status: 'finishing' },
      { returnDocument: 'after' } // return the updated document
    )
    if (!battle) return
    await emitBattleUpdate(code)

    await Promise.allSettled([...(activeJobs.get(code)?.values() ?? [])])
    await autoSubmitLatestCode(battle._id)
    await saveResults(battle._id)

    await Room.updateOne({ code }, { status: 'ended' })
    io.to(lobbyChannel(code)).emit('battle:ended', { code })
    console.log(`Battle ${code} ended`)

    // M12: compare everyone's submissions. In the background: the results page does not wait for it.
    checkBattlePlagiarism(battle._id).catch((err) => console.error(`Plagiarism check failed for ${code}:`, err))
    // M9: an AI review of each player's best submission, written in the background (results open at once)
    queueBattleReviews(battle._id).catch((err) => console.error(`Queueing AI reviews failed for ${code}:`, err))
  } finally {
    finishing.delete(code)
  }
}

// Judge the code each player had in their editor when time ran out, unless it was already submitted
// Players who solved it or used every attempt are skipped; otherwise this uses one of their attempts.
async function autoSubmitLatestCode(battleId) {
  const battle = await Battle.findById(battleId) // fresh: includes the submissions that just finished
  const room = await Room.findById(battle.room)
  const problem = await getProblemForRoom(room)

  const toSubmit = []
  for (const p of battle.participants) {
    if (isDone(p, battle.maxAttempts)) continue
    const { language, code } = p.draft ?? {}
    if (!room.settings.languages.includes(language)) continue // no code was ever sent
    if (!code.trim() || code === problem.starterCode[language]) continue // nothing written
    const last = await Submission.findOne({ battle: battle._id, user: p.user }).sort({ createdAt: -1 })
    if (last && last.language === language && last.code === code) continue // already judged
    toSubmit.push({ userId: p.user.toString(), language, code })
  }

  for (let i = 0; i < toSubmit.length; i += AUTO_SUBMITS_AT_ONCE) {
    const group = toSubmit.slice(i, i + AUTO_SUBMITS_AT_ONCE)
    const results = await Promise.allSettled(
      group.map((s) => judgeAndRecord({ room, battle, ...s, auto: true, submittedAt: battle.endsAt }))
    )
    results.forEach((r, j) => {
      if (r.status === 'rejected') console.error(`Auto-submit failed for ${group[j].userId}:`, r.reason.message)
    })
  }
}

async function saveResults(battleId) {
  const battle = await findBattle({ _id: battleId })
  const userIds = battle.participants.map((p) => p.user)
  const users = await User.find({ _id: { $in: userIds } }).select('rating')
  const ratingOf = new Map(users.map((u) => [u._id.toString(), u.rating]))

  const ranked = rankPlayers(
    battle.participants.map((p, index) => ({
      index, // position in the participants array, to save the results in the right place
      userId: p.user.toString(),
      name: p.name,
      bestPassed: p.bestPassed,
      bestAt: p.bestAt,
      submissions: p.submissions, // a battle where nobody submitted is unrated
      rating: ratingOf.get(p.user.toString()) ?? STARTING_RATING,
    }))
  )
  const changes = calculateRatingChanges(ranked)

  const results = { status: 'ended', endedAt: new Date(), endReason: battle.endReason ?? 'time_up' }
  ranked.forEach((p, i) => {
    results[`participants.${p.index}.rank`] = p.rank
    results[`participants.${p.index}.ratingBefore`] = p.rating
    results[`participants.${p.index}.ratingChange`] = changes[i]
    results[`participants.${p.index}.ratingAfter`] = p.rating + changes[i]
  })
  const saved = await Battle.updateOne({ _id: battleId, status: 'finishing' }, { $set: results })

  // Only whoever actually marked the battle as ended updates the ratings, so they never change twice
  if (saved.modifiedCount === 1 && ranked.length) {
    await User.bulkWrite(
      ranked.map((p, i) => ({ updateOne: { filter: { _id: p.userId }, update: { $inc: { rating: changes[i] } } } }))
    )
  }
}

/* ---------- Submissions and code drafts ---------- */

/*
  Use one of the player's Submit attempts. A single atomic update: it only succeeds if the player
  has attempts left and has not solved the problem yet, so even two requests sent at the same
  moment cannot go over the limit.
*/
async function takeAttempt(battle, userId) {
  const taken = await Battle.updateOne(
    {
      _id: battle._id,
      participants: {
        $elemMatch: { user: userId, submissions: { $lt: battle.maxAttempts }, bestVerdict: { $ne: 'accepted' } },
      },
    },
    { $inc: { 'participants.$.submissions': 1 } }
  )
  if (taken.modifiedCount === 1) return

  const me = (await findBattle({ _id: battle._id }))?.findParticipant(userId)
  if (!me) throw new AppError(403, 'You are not in this battle')
  if (me.bestVerdict === 'accepted') throw new AppError(400, 'You already solved this problem')
  throw new AppError(400, `No attempts left: you used all ${battle.maxAttempts}`)
}

// Give the attempt back when the judge itself failed (e.g. Judge0 unreachable): not the player's fault
async function returnAttempt(battle, userId) {
  await Battle.updateOne(
    { _id: battle._id, 'participants.user': userId },
    { $inc: { 'participants.$.submissions': -1 } }
  )
}

/*
  Judge a submission and save it, then update the leaderboard. Used by the Submit button and by
  auto-submit. Uses one attempt (throws if none are left). While it runs the player shows as
  "judging", and finishBattle waits for it. battle: needs _id and maxAttempts.
*/
export async function judgeAndRecord({ room, battle, userId, language, code, auto = false, submittedAt = new Date() }) {
  await takeAttempt(battle, userId)

  const work = (async () => {
    let result
    try {
      result = await judgeSubmission(await getProblemForRoom(room), language, code)
    } catch (err) {
      await returnAttempt(battle, userId)
      throw err
    }
    await recordSubmission({ battle, userId, language, code, result, auto, submittedAt })
    return result
  })()

  if (!activeJobs.has(room.code)) activeJobs.set(room.code, new Map())
  const jobs = activeJobs.get(room.code)
  jobs.set(userId, work)
  emitBattleUpdateLater(room.code) // shows "judging..."

  const done = () => {
    if (jobs.get(userId) === work) jobs.delete(userId)
    emitBattleUpdateLater(room.code) // new leaderboard
    endIfEveryoneDone(room.code).catch((err) => console.error(`Could not end battle ${room.code}:`, err))
  }
  work.then(done, done)
  return work
}

async function recordSubmission({ battle, userId, language, code, result, auto, submittedAt }) {
  await Submission.create({
    battle: battle._id,
    user: userId,
    language,
    code,
    verdict: result.verdict,
    passed: result.passed,
    total: result.total,
    auto,
    submittedAt,
  })

  // It becomes the player's best if it is their first, or passes more tests than their best so far
  await Battle.updateOne(
    {
      _id: battle._id,
      participants: {
        $elemMatch: { user: userId, $or: [{ bestVerdict: null }, { bestPassed: { $lt: result.passed } }] },
      },
    },
    {
      $set: {
        'participants.$.bestPassed': result.passed,
        'participants.$.bestVerdict': result.verdict,
        'participants.$.bestAt': submittedAt,
        'participants.$.bestLanguage': language,
      },
    }
  )
}

// Save the code in a player's editor (sent every few seconds while they type).
// Returns true if it was saved (the player is in a battle that is still running).
export async function saveDraft(roomCode, userId, language, code) {
  const result = await Battle.updateOne(
    {
      code: roomCode,
      status: 'live',
      endsAt: { $gt: new Date(Date.now() - GRACE_PERIOD_MS) },
      'participants.user': userId,
    },
    { $set: { 'participants.$.draft': { language, code, savedAt: new Date() } } }
  )
  return result.matchedCount === 1
}

/*
  M11 "Allow back" during a running battle: put a kicked player back into the battle.
  Kicking removed their leaderboard entry, but their submissions are still saved, so their used
  attempts and best result are rebuilt from those: being kicked and let back in never gives
  anyone extra attempts. Returns false if the battle is no longer running (or they are already in it).
*/
export async function readmitPlayer(battle, user) {
  const submissions = await Submission.find({ battle: battle._id, user: user._id })
    .select('verdict passed language submittedAt')
    .sort({ submittedAt: 1 })
  // Same rule as recordSubmission: more tests passed is better; among equals the earliest counts
  let best = null
  for (const s of submissions) {
    if (!best || s.passed > best.passed) best = s
  }
  const participant = {
    user: user._id,
    name: user.name,
    submissions: submissions.length,
    bestPassed: best?.passed ?? 0,
    bestVerdict: best?.verdict ?? null,
    bestAt: best?.submittedAt ?? null,
    bestLanguage: best?.language ?? null,
  }
  const added = await Battle.updateOne(
    { _id: battle._id, status: 'live', 'participants.user': { $ne: user._id } },
    { $push: { participants: participant } }
  )
  return added.modifiedCount === 1
}

/* ---------- Server start ---------- */

// After a server restart, pick up the timers of battles that were running
export async function resumeBattles() {
  try {
    const battles = await Battle.find({ status: { $in: ['live', 'finishing'] } }).select('code endsAt status')
    for (const battle of battles) {
      if (battle.status === 'finishing') {
        finishBattle(battle.code).catch((err) => console.error(`Could not finish battle ${battle.code}:`, err))
      } else {
        scheduleFinish(battle.code, battle.endsAt)
      }
    }
    if (battles.length) console.log(`Resumed ${battles.length} battle(s)`)

    // Rooms started before the battle engine existed have no battle: close them
    const roomsWithBattles = await Battle.distinct('room')
    await Room.updateMany({ status: 'live', _id: { $nin: roomsWithBattles } }, { status: 'ended' })

    // M12: battles that ended just before a restart may have missed their plagiarism check
    checkMissedBattles().catch((err) => console.error('Plagiarism check after restart failed:', err.message))
    // M9: reviews still waiting, and battles that ended just before the restart
    resumeReviews().catch((err) => console.error('Resuming AI reviews failed:', err.message))
  } catch (err) {
    console.error('Could not resume battles:', err.message)
  }
}
