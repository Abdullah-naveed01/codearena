// Shows the ready pool of AI problems, slot by slot. With --fill N, makes up to N problems now
// (each uses 1-3 Gemini requests), the same way the server's slow background refill does.
//   npm run problems:pool                 (status only)
//   npm run problems:pool -- --fill 3
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import { poolStatus, refillOnce } from '../services/problems/problemPool.js'

const fillIndex = process.argv.indexOf('--fill')
const fill = fillIndex === -1 ? 0 : Number(process.argv[fillIndex + 1] ?? 1)

async function printStatus() {
  const slots = await poolStatus()
  console.table(slots.map((s) => ({ difficulty: s.difficulty, topic: s.topic, ready: `${s.ready}/${s.target}` })))
  return slots
}

await connectDB()
let slots = await printStatus()
for (let i = 0; i < fill && slots.some((s) => s.ready < s.target); i++) {
  const started = Date.now()
  await refillOnce()
  console.log(`refill step ${i + 1} took ${((Date.now() - started) / 1000).toFixed(1)} s`)
  slots = await printStatus()
}
await mongoose.disconnect()
