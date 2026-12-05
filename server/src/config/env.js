import dotenv from 'dotenv'

dotenv.config()

// A whole number from the environment, or the default when it is missing or not a number
function numberSetting(name, fallback) {
  const value = Number.parseInt(process.env[name], 10)
  return Number.isInteger(value) && value >= 0 ? value : fallback
}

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
  // Ready pool of AI problems (see services/problems/problemPool.js). PROBLEM_POOL_SIZE=0 turns refilling off.
  PROBLEM_POOL_SIZE: numberSetting('PROBLEM_POOL_SIZE', 2), // problems kept ready per difficulty and topic
  PROBLEM_POOL_TOPICS: numberSetting('PROBLEM_POOL_TOPICS', 2), // most used room topics kept ready, besides "Any"
  PROBLEM_POOL_REFILL_MINUTES: numberSetting('PROBLEM_POOL_REFILL_MINUTES', 3), // at most one new problem this often
  PROBLEM_POOL_DAILY_CALLS: numberSetting('PROBLEM_POOL_DAILY_CALLS', 24), // Gemini requests the pool may use per day
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  // Code judge (M6). JUDGE_MODE: 'judge0' (default, sandboxed, remote) or 'local' (DEVELOPMENT ONLY:
  // runs code on this computer with node / python / g++, see services/judge/localRunner.js).
  JUDGE_MODE: (process.env.JUDGE_MODE || 'judge0').trim().toLowerCase(),
  // Judge0 backends, tried in order: if one times out or fails, the next one is asked
  JUDGE0_URL: process.env.JUDGE0_URL || 'https://judge0-ce.p.rapidapi.com',
  JUDGE0_API_KEY: process.env.JUDGE0_API_KEY,
  JUDGE0_FALLBACK_URL: process.env.JUDGE0_FALLBACK_URL || '',
  JUDGE0_FALLBACK_API_KEY: process.env.JUDGE0_FALLBACK_API_KEY || '',
  // How long to wait for one batch of tests on one backend before retrying / failing over
  JUDGE_MAX_WAIT_SECONDS: numberSetting('JUDGE_MAX_WAIT_SECONDS', 120),
  // Local mode: the commands to use (found automatically when empty: python3 / python / py -3, g++)
  LOCAL_PYTHON: process.env.LOCAL_PYTHON || '',
  LOCAL_GXX: process.env.LOCAL_GXX || 'g++',
  // Local mode in Docker on Linux only: run players' programs as this low-privilege user (e.g. "runner")
  // instead of the server's own user. Needs the server to run as root. Leave empty on a laptop.
  JUDGE_SANDBOX_USER: (process.env.JUDGE_SANDBOX_USER || '').trim(),
}
