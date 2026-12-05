// Run the plagiarism check (M12) on ended battles, e.g. battles that ended before M12 existed.
// Usage: npm run plagiarism:check            every ended battle
//        npm run plagiarism:check -- ABC234  one battle (room code)
import mongoose from 'mongoose'
import { env } from '../config/env.js'
import Battle from '../models/Battle.js'
import { checkBattlePlagiarism } from '../services/anticheat/plagiarismCheck.js'

const code = process.argv[2]?.trim().toUpperCase()

await mongoose.connect(env.MONGO_URI)
const battles = await Battle.find({ status: 'ended', ...(code ? { code } : {}) }).select('_id code').sort({ endedAt: 1 })
if (!battles.length) console.log(code ? `No ended battle with code ${code}` : 'No ended battles')

let flagged = 0
for (const b of battles) {
  const pairs = await checkBattlePlagiarism(b._id)
  flagged += pairs
  console.log(`${b.code}: ${pairs} similar pair(s)`)
}
console.log(`Checked ${battles.length} battle(s), ${flagged} flagged pair(s) in total`)
await mongoose.disconnect()
