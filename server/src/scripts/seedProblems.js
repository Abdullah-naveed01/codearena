// Fill the Practice problem bank with 30 hand-written classic problems (no AI).
// Usage: npm run problems:seed
//
// Every problem goes through the same checks as an AI-generated one (services/ai/problemGenerator.js):
//   1. checkGeneratedProblem: all fields present, 2 examples, at least 10 different hidden test inputs.
//   2. buildHiddenTests: the Python reference solution runs on Judge0 for the examples and every hidden
//      test. Its outputs become the expected outputs, and they must match the examples' outputs.
//      The starter code must run in all 3 languages.
// Safe to run again: a problem is skipped when its slug, or a problem with the same title, is already
// in the database. A problem that fails a check is reported and not saved.
import mongoose from 'mongoose'
import { env } from '../config/env.js'
import Problem from '../models/Problem.js'
import { SEED_PROBLEMS } from '../problems/seed/index.js'
import { buildHiddenTests, checkGeneratedProblem } from '../services/ai/problemGenerator.js'

// The large tests (n up to 10^5) are much bigger than the AI's 5000-character tests
const SEED_MAX_INPUT_LENGTH = 1_000_000
const PARALLEL = 2 // problems checked on Judge0 at the same time

// "Two Sum!" and "two-sum" are the same title
const titleKey = (title) => title.toLowerCase().replace(/[^a-z0-9]/g, '')

// Check one seed problem on Judge0. Returns the document to save, or throws with the reason.
async function validate(seed) {
  const draft = checkGeneratedProblem(seed, { maxInputLength: SEED_MAX_INPUT_LENGTH })
  const starterBefore = { ...draft.starterCode }
  const hiddenTests = await buildHiddenTests(draft)
  // buildHiddenTests swaps broken starter code for a template; for hand-written code that is a bug
  const broken = Object.keys(starterBefore).filter((language) => draft.starterCode[language] !== starterBefore[language])
  if (broken.length) throw new Error(`the starter code does not run in ${broken.join(', ')}`)

  return {
    title: draft.title,
    difficulty: seed.difficulty,
    topic: seed.topic,
    description: draft.description,
    inputFormat: draft.inputFormat,
    outputFormat: draft.outputFormat,
    examples: draft.examples,
    hiddenTests,
    referenceSolution: { language: 'python', code: draft.referenceSolution },
    starterCode: draft.starterCode,
    source: 'builtin',
    slug: seed.slug,
  }
}

// Count by a field, e.g. { easy: 3, hard: 1 }
const countBy = (items, field) => items.reduce((counts, item) => ({ ...counts, [item[field]]: (counts[item[field]] ?? 0) + 1 }), {})

function printCounts(label, counts, order) {
  console.log(`${label}:`)
  for (const key of order ?? Object.keys(counts).sort()) {
    if (counts[key]) console.log(`  ${key.padEnd(20)} ${counts[key]}`)
  }
}

await mongoose.connect(env.MONGO_URI)

// Skip problems that are already saved: same slug (an earlier seed run) or the same title (any source)
const existing = await Problem.find().select('slug title')
const savedSlugs = new Set(existing.map((p) => p.slug).filter(Boolean))
const savedTitles = new Map(existing.map((p) => [titleKey(p.title), p.title]))
const toAdd = []
const skipped = []
for (const seed of SEED_PROBLEMS) {
  if (savedSlugs.has(seed.slug)) skipped.push(`${seed.title} (already seeded)`)
  else if (savedTitles.has(titleKey(seed.title))) skipped.push(`${seed.title} (same title as "${savedTitles.get(titleKey(seed.title))}")`)
  else toAdd.push(seed)
}

console.log(`${SEED_PROBLEMS.length} seed problems, ${skipped.length} already in the database, ${toAdd.length} to check on Judge0 (${env.JUDGE0_URL})`)
const started = Date.now()
const added = []
const failed = []

// A small pool: PARALLEL problems at a time, so Judge0 is not flooded
let next = 0
async function worker() {
  while (next < toAdd.length) {
    const seed = toAdd[next++]
    const tookSince = Date.now()
    try {
      const doc = await validate(seed)
      // Upsert by slug: two runs at the same time still cannot save a problem twice
      const result = await Problem.updateOne({ slug: seed.slug }, { $setOnInsert: doc }, { upsert: true })
      if (result.upsertedCount) added.push(seed)
      else skipped.push(`${seed.title} (already seeded)`)
      const seconds = ((Date.now() - tookSince) / 1000).toFixed(1)
      console.log(`  added   ${seed.difficulty.padEnd(6)} ${seed.topic.padEnd(19)} ${seed.title} (${doc.hiddenTests.length} hidden tests, ${seconds} s)`)
    } catch (err) {
      failed.push({ seed, reason: err.message })
      console.log(`  FAILED  ${seed.difficulty.padEnd(6)} ${seed.topic.padEnd(19)} ${seed.title}: ${err.message}`)
    }
  }
}
await Promise.all(Array.from({ length: PARALLEL }, worker))

console.log('')
console.log(`Done in ${((Date.now() - started) / 1000).toFixed(0)} s: ${added.length} added, ${skipped.length} skipped, ${failed.length} failed.`)
for (const line of skipped) console.log(`  skipped: ${line}`)
if (added.length) {
  printCounts('Added by difficulty', countBy(added, 'difficulty'), ['easy', 'medium', 'hard'])
  printCounts('Added by topic', countBy(added, 'topic'))
}

await mongoose.disconnect()
process.exit(failed.length ? 1 : 0)
