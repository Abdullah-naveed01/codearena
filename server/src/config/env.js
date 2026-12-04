import dotenv from 'dotenv'

dotenv.config()

export const env = {
  PORT: process.env.PORT || 5000,
  MONGO_URI: process.env.MONGO_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  // AI (M4, M9): Google Gemini. GEMINI_MODEL can be any model name from Google AI Studio.
  // GEMINI_FALLBACK_MODEL (one name, or several separated by commas) is asked, in order, when the
  // first one is overloaded or out of quota. Each model has its own free daily quota.
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODELS: [
    process.env.GEMINI_MODEL || 'gemini-3.6-flash',
    ...(process.env.GEMINI_FALLBACK_MODEL || 'gemini-flash-lite-latest,gemini-3.1-flash-lite').split(',').map((m) => m.trim()).filter(Boolean),
  ],
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  // Code judge (M6): the Judge0 API. See .env.example for the options.
  JUDGE0_URL: process.env.JUDGE0_URL || 'https://judge0-ce.p.rapidapi.com',
  JUDGE0_API_KEY: process.env.JUDGE0_API_KEY,
}
