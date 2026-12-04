import { isWin as isOutrightWin, STARTING_RATING } from '../battle/scoring.js'

/*
  Profile statistics and badges (M2). Pure functions: they only work on data passed in,
  so they are easy to test and explain.

  battles:     the user's ended battles (oldest first), each with its participants
  submissions: every Submit the user made ({ battle, language, verdict, submittedAt })
  userId:      the user, as a string
*/

const LANGUAGES = ['javascript', 'python', 'cpp']
const SPEED_DEMON_MS = 2 * 60 * 1000

// A win: an outright #1 against at least one other player (see isWin in scoring.js).
// A shared #1 is a draw, and alone in a battle you are always #1, which is not a win either.
export function isWin(battle, me) {
  return isOutrightWin(me.rank, battle.participants)
}

const findMe = (battle, userId) => battle.participants.find((p) => p.user.toString() === userId)

// One row of the battle history table
export function toHistoryEntry(battle, userId) {
  const me = findMe(battle, userId)
  return {
    code: battle.code,
    problemTitle: battle.problem?.title ?? 'Unknown problem',
    endedAt: battle.endedAt,
    rank: me.rank,
    players: battle.participants.length,
    passed: me.bestPassed,
    total: battle.totalTests,
    attempts: me.submissions,
    maxAttempts: battle.maxAttempts,
    bestVerdict: me.bestVerdict,
    ratingChange: me.ratingChange,
    ratingAfter: me.ratingAfter,
  }
}

// The most used item in a list, or null (ties: the one seen first)
function mostCommon(items) {
  const counts = new Map()
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1)
  let best = null
  for (const [item, count] of counts) if (best === null || count > counts.get(best)) best = item
  return best
}

export function computeProfile({ battles, submissions, userId, currentRating }) {
  const mine = battles.map((battle) => ({ battle, me: findMe(battle, userId) })).filter((b) => b.me)

  // ---- Stats ----
  const battlesPlayed = mine.length
  const wins = mine.filter(({ battle, me }) => isWin(battle, me)).length
  const acceptedSubmissions = submissions.filter((s) => s.verdict === 'accepted')

  // ---- Rating over time: where the user started, then one point per battle ----
  const startRating = mine[0]?.me.ratingBefore ?? STARTING_RATING
  const ratingHistory = [{ label: 'Start', rating: startRating, change: null, problemTitle: null, code: null, date: null }]
  for (const { battle, me } of mine) {
    if (me.ratingAfter === null || me.ratingAfter === undefined) continue
    ratingHistory.push({
      label: `#${ratingHistory.length}`,
      date: battle.endedAt,
      rating: me.ratingAfter,
      change: me.ratingChange,
      problemTitle: battle.problem?.title ?? null,
      code: battle.code,
    })
  }
  const bestRating = Math.max(currentRating, ...ratingHistory.map((p) => p.rating))

  const stats = {
    battlesPlayed,
    wins,
    winRate: battlesPlayed ? Math.round((wins / battlesPlayed) * 100) : 0, // percent
    totalSubmissions: submissions.length,
    acceptedSubmissions: acceptedSubmissions.length,
    accuracy: submissions.length ? Math.round((acceptedSubmissions.length / submissions.length) * 100) : null, // percent
    favouriteLanguage: mostCommon(submissions.map((s) => s.language)),
    bestRating,
  }

  // ---- Badge checks ----
  // First-Try Accepted: the first Submit in some battle was accepted
  const firstSubmitByBattle = new Map()
  for (const s of [...submissions].sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt))) {
    const key = s.battle.toString()
    if (!firstSubmitByBattle.has(key)) firstSubmitByBattle.set(key, s)
  }
  const firstTry = [...firstSubmitByBattle.values()].some((s) => s.verdict === 'accepted')

  // Speed Demon: solved within 2 minutes of the battle starting
  const fastest = mine
    .filter(({ me }) => me.bestVerdict === 'accepted' && me.bestAt)
    .map(({ battle, me }) => new Date(me.bestAt) - new Date(battle.startedAt))
    .reduce((min, ms) => Math.min(min, ms), Infinity)

  // Polyglot: accepted at least once in every language
  const acceptedLanguages = new Set(acceptedSubmissions.map((s) => s.language))
  const languagesDone = LANGUAGES.filter((l) => acceptedLanguages.has(l)).length

  const badge = (id, name, howToEarn, earned, progress = null) => ({ id, name, howToEarn, earned, progress })
  const badges = [
    badge('first_win', 'First Win', 'Finish #1 on your own (not tied) in a battle with other players', wins >= 1),
    badge('battles_5', '5 Battles', 'Play 5 battles', battlesPlayed >= 5, `${Math.min(battlesPlayed, 5)}/5`),
    badge('battles_10', '10 Battles', 'Play 10 battles', battlesPlayed >= 10, `${Math.min(battlesPlayed, 10)}/10`),
    badge('first_try', 'First-Try Accepted', 'Get Accepted with your first Submit in a battle', firstTry),
    badge('speed_demon', 'Speed Demon', 'Solve a battle problem in under 2 minutes', fastest < SPEED_DEMON_MS),
    badge('rating_1300', '1300 Rating', 'Reach a rating of 1300', bestRating >= 1300, `${bestRating}/1300`),
    badge('polyglot', 'Polyglot', 'Get Accepted in JavaScript, Python and C++', languagesDone === LANGUAGES.length, `${languagesDone}/3`),
  ]

  return { stats, badges, ratingHistory }
}
