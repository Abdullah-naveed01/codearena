import mongoose from 'mongoose'
import { env } from './env.js'

export async function connectDB() {
  if (!env.MONGO_URI) {
    console.warn('MONGO_URI not set; skipping database connection')
    return
  }
  try {
    await mongoose.connect(env.MONGO_URI)
    console.log('MongoDB connected')
  } catch (err) {
    // Keep the server running so /api/health still works without a database.
    console.error('MongoDB connection failed:', err.message)
  }
}
