// Ranking and ELO rating: pure functions (no database), so they are easy to test and explain.

export const STARTING_RATING = 1200
export const K_FACTOR = 32 // the most a rating can move after a battle against one opponent

/*
  Is player a better than player b?
    1. More tests passed wins.
    2. Same number of tests: the one who reached that score first wins.
  With 0 tests passed nobody has scored yet, so the time does not count.
*/
function compare(a, b) {
  if (a.bestPassed !== b.bestPassed) return b.bestPassed - a.bestPassed
  if (a.bestPassed === 0) return 0
  return new Date(a.bestAt).getTime() - new Date(b.bestAt).getTime()
}

/*
  Sort players and give each a rank. Players who are exactly tied share a rank
  ("standard competition ranking": 1, 2, 2, 4).
  players: [{ bestPassed, bestAt, name, ... }]  ->  same objects, sorted, each with `rank`
*/
export function rankPlayers(players) {
  const sorted = [...players].sort((a, b) => compare(a, b) || a.name.localeCompare(b.name))
  const ranked = []
  sorted.forEach((player, i) => {
    // A player tied with the one above takes the same rank
    const tiedWithPrevious = i > 0 && compare(sorted[i - 1], player) === 0
    ranked.push({ ...player, rank: tiedWithPrevious ? ranked[i - 1].rank : i + 1 })
  })
  return ranked
}

/*
  A win is an outright #1: first place, not shared, against at least one other player.
  A shared #1 (e.g. nobody passed a test, or exactly the same score and time) is a draw.
  participants: every player of the battle, with their rank
*/
export function isWin(rank, participants) {
  return rank === 1 && participants.length >= 2 && participants.filter((p) => p.rank === 1).length === 1
}

// Chance that a player rated `rating` beats one rated `opponentRating` (standard ELO formula)
export function expectedScore(rating, opponentRating) {
  return 1 / (1 + 10 ** ((opponentRating - rating) / 400))
}

/*
  Multiplayer ELO: every player is compared with every other player as if they had played
  a one-on-one game. Finishing above someone counts as a win (1), the same rank as a draw (0.5),
  below as a loss (0). Beating a higher-rated player earns more than beating a lower-rated one.
  The total is divided by (number of opponents) so a big battle does not move ratings more
  than a small one.

  A battle where nobody submitted anything (e.g. the host ended it straight away) is not a real
  game: everyone would "draw", and the higher-rated players would lose points for it. Such a battle
  is unrated: every change is 0.

  players: [{ rank, rating, submissions }]  ->  [rating change per player], same order, whole numbers
*/
export function isRatedBattle(players) {
  return players.length >= 2 && players.some((p) => p.submissions > 0)
}

export function calculateRatingChanges(players) {
  if (!isRatedBattle(players)) return players.map(() => 0) // alone, or nobody submitted
  const opponents = players.length - 1

  return players.map((player) => {
    let total = 0
    for (const other of players) {
      if (other === player) continue
      const actual = player.rank < other.rank ? 1 : player.rank === other.rank ? 0.5 : 0
      total += actual - expectedScore(player.rating, other.rating)
    }
    return Math.round((K_FACTOR * total) / opponents)
  })
}
