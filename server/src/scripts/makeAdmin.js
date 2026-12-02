// Promote an existing user to admin (admins cannot sign up through the website).
// Usage: npm run make-admin -- someone@example.com
import mongoose from 'mongoose'
import { env } from '../config/env.js'
import User from '../models/User.js'

const email = process.argv[2]?.trim().toLowerCase()
if (!email) {
  console.error('Usage: npm run make-admin -- <email>')
  process.exit(1)
}

await mongoose.connect(env.MONGO_URI)
const user = await User.findOneAndUpdate({ email }, { role: 'admin' }, { returnDocument: 'after' })
console.log(user ? `${user.email} is now an admin` : `No user found with email ${email}`)
await mongoose.disconnect()
process.exit(user ? 0 : 1)
