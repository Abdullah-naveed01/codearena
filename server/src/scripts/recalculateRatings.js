// Recalculate every stored rating from scratch with the current ELO rules (services/battle/scoring.js).
// Replays all finished battles in the order they ended, starting everyone at the starting rating,
// using the ranks saved in each battle. Fixes ratingBefore/After/Change in every battle and users' ratings.
//
// Usage (in server/):
//   npm run ratings:recalculate            shows what would change (nothing is written)
//   npm run ratings:recalculate -- --apply writes the changes
import mongoose from 'mongoose'
import { env } from '../config/env.js'
import Battle from '../models/Battle.js'
import User from '../models/User.js'
import { calculateRatingChanges, STARTING_RATING } from '../services/battle/scoring.js'

const apply = process.argv.includes('--apply')
await mongoose.connect(env.MONGO_URI)

// A battle that ends while this runs would change ratings in the middle of the recalculation
const running = await Battle.countDocuments({ status: { $in: ['live', 'finishing'] } })
if (running && apply) {
  console.error(`${running} battle(s) are still running. Wait until they end, then run this again.`)
  await mongoose.disconnect()
  process.exit(1)
}

const battles = await Battle.find({ status: 'ended' })
  .select('code problem endedAt participants.user participants.name participants.rank participants.submissions participants.ratingBefore participants.ratingAfter participants.ratingChange')
  .sort({ endedAt: 1 })
  .lean()

const ratings = new Map() // user id -> rating while replaying
const battleUpdates = []
for (const battle of battles) {
  const players = battle.participants.map((p) => ({
    rank: p.rank,
    submissions: p.submissions,
    rating: ratings.get(p.user.toString()) ?? STARTING_RATING,
  }))
  const changes = calculateRatingChanges(players)

  const set = {}
  const lines = []
  battle.participants.forEach((p, i) => {
    const before = players[i].rating
    const after = before + changes[i]
    ratings.set(p.user.toString(), after)
    if (p.ratingBefore !== before || p.ratingAfter !== after || p.ratingChange !== changes[i]) {
      set[`participants.${i}.ratingBefore`] = before
      set[`participants.${i}.ratingChange`] = changes[i]
      set[`participants.${i}.ratingAfter`] = after
      lines.push(`    ${p.name}: ${p.ratingBefore} -> ${p.ratingAfter} (${p.ratingChange}) becomes ${before} -> ${after} (${changes[i]})`)
    }
  })
  if (lines.length) {
    console.log(`Battle ${battle.code} "${battle.problem?.title}" (${battle.endedAt.toISOString().slice(0, 10)}):`)
    lines.forEach((line) => console.log(line))
    battleUpdates.push({ updateOne: { filter: { _id: battle._id }, update: { $set: set } } })
  }
}

// Users: the rating after their last battle. Users who never finished a battle keep the starting rating.
const users = await User.find().select('name rating')
const userUpdates = []
for (const user of users) {
  const rating = ratings.get(user._id.toString()) ?? STARTING_RATING
  if (user.rating !== rating) {
    console.log(`User ${user.name}: rating ${user.rating} becomes ${rating}`)
    userUpdates.push({ updateOne: { filter: { _id: user._id }, update: { $set: { rating } } } })
  }
}

console.log(`\n${battles.length} finished battles replayed: ${battleUpdates.length} battles and ${userUpdates.length} users need changes.`)
if (!apply) {
  console.log('Nothing was written. Run again with -- --apply to save these changes.')
} else {
  if (battleUpdates.length) await Battle.bulkWrite(battleUpdates)
  if (userUpdates.length) await User.bulkWrite(userUpdates)
  console.log('Saved.')
}

await mongoose.disconnect()
