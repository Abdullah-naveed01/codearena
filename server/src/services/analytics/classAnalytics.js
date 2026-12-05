/*
  M11 class analytics: pure functions (no database), so they are easy to test and explain.

  Input: one host's ended battles and the Submit attempts made in them.
    battles:     [{ id, code, startedAt, problemTitle, topic, difficulty, totalTests,
                    participants: [{ userId, name, bestPassed, bestVerdict }] }]
    submissions: [{ battleId, userId, verdict }]

  Measures (the same definitions as on profiles, M2):
    score      a player's best result in a battle: tests passed / total tests, in %
    solve rate share of players (per battle) whose best submission was Accepted
    accuracy   accepted Submit attempts / all Submit attempts (auto-submits at the end included)
*/

export const DIFFICULTY_ORDER = ['easy', 'medium', 'hard']
const WEAKEST_TOPICS = 3

const round1 = (x) => Math.round(x * 10) / 10
const percent = (part, whole) => (whole ? round1((part / whole) * 100) : null)

// A running total for one group (a topic, a difficulty, a player...)
function emptyGroup() {
  return { battles: new Set(), participations: 0, scoreSum: 0, solved: 0, submissions: 0, accepted: 0 }
}

function addResult(group, battle, participant) {
  group.battles.add(battle.id)
  group.participations++
  group.scoreSum += battle.totalTests ? (participant.bestPassed / battle.totalTests) * 100 : 0
  if (participant.bestVerdict === 'accepted') group.solved++
}

function addSubmission(group, verdict) {
  group.submissions++
  if (verdict === 'accepted') group.accepted++
}

function summary(group) {
  return {
    battles: group.battles.size,
    participations: group.participations,
    averageScore: group.participations ? round1(group.scoreSum / group.participations) : null,
    solveRate: percent(group.solved, group.participations),
    accuracy: percent(group.accepted, group.submissions),
    submissions: group.submissions,
  }
}

// Topics are typed by hosts, so "strings" and "Strings " are the same topic
const topicKey = (topic) => (topic || 'Any').trim().toLowerCase()

export function buildClassAnalytics({ battles, submissions }) {
  const overall = emptyGroup()
  const topics = new Map() // key -> { label, group }
  const difficulties = new Map(DIFFICULTY_ORDER.map((d) => [d, emptyGroup()]))
  const players = new Map() // userId -> { name, group }
  const battleById = new Map(battles.map((b) => [b.id, b]))
  const overTime = []

  const topicGroup = (battle) => {
    const key = topicKey(battle.topic)
    if (!topics.has(key)) topics.set(key, { label: (battle.topic || 'Any').trim(), group: emptyGroup() })
    return topics.get(key).group
  }

  // Oldest first, so a player's name is the one from their latest battle
  for (const battle of [...battles].sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt))) {
    const thisBattle = emptyGroup()
    for (const p of battle.participants) {
      for (const group of [overall, topicGroup(battle), difficulties.get(battle.difficulty), thisBattle]) {
        if (group) addResult(group, battle, p)
      }
      if (!players.has(p.userId)) players.set(p.userId, { name: p.name, group: emptyGroup() })
      const player = players.get(p.userId)
      player.name = p.name
      addResult(player.group, battle, p)
    }
    if (battle.participants.length) {
      const s = summary(thisBattle)
      overTime.push({
        code: battle.code,
        date: battle.startedAt,
        problemTitle: battle.problemTitle,
        players: battle.participants.length,
        averageScore: s.averageScore,
        solveRate: s.solveRate,
      })
    }
  }

  const verdicts = {}
  for (const s of submissions) {
    const battle = battleById.get(s.battleId)
    if (!battle) continue
    verdicts[s.verdict] = (verdicts[s.verdict] ?? 0) + 1
    for (const group of [overall, topicGroup(battle), difficulties.get(battle.difficulty), players.get(s.userId)?.group]) {
      if (group) addSubmission(group, s.verdict)
    }
  }

  const byTopic = [...topics.values()]
    .map(({ label, group }) => ({ topic: label, ...summary(group) }))
    .filter((t) => t.participations > 0)
    .sort((a, b) => a.topic.localeCompare(b.topic))

  // Where players struggle most: the lowest average score first (then the lowest solve rate).
  // A topic everybody solved is not a struggle.
  const struggles = [...byTopic]
    .filter((t) => t.solveRate < 100)
    .sort((a, b) => a.averageScore - b.averageScore || a.solveRate - b.solveRate)
    .slice(0, WEAKEST_TOPICS)

  const byDifficulty = DIFFICULTY_ORDER.map((difficulty) => ({ difficulty, ...summary(difficulties.get(difficulty)) }))

  return {
    overview: { ...summary(overall), players: players.size },
    byTopic,
    byDifficulty,
    struggles,
    overTime,
    verdicts,
    players: [...players.entries()]
      .map(([userId, { name, group }]) => ({ userId, name, ...summary(group), solved: group.solved }))
      .sort((a, b) => b.averageScore - a.averageScore || a.name.localeCompare(b.name)),
  }
}
