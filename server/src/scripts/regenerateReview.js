// Write the AI code review (M9) of one submission again, with the current reviewer, and print it.
// Usage: npm run review:regenerate -- <submissionId>
//   <submissionId>: a battle Submission or a PracticeSubmission that already has a review.
// The new review replaces the stored one; the player sees it the next time they open it.
// Prints the review only (never the hidden tests or the reference solution the AI was given).
import mongoose from 'mongoose'
import { env } from '../config/env.js'
import AiReview from '../models/AiReview.js'
import { writeReview } from '../services/ai/reviewQueue.js'

const id = process.argv[2]?.trim()
if (!id || !mongoose.isValidObjectId(id)) {
  console.error('Usage: npm run review:regenerate -- <submissionId>')
  process.exit(1)
}

await mongoose.connect(env.MONGO_URI)
try {
  const review = await AiReview.findOne({ $or: [{ submission: id }, { practiceSubmission: id }] })
  if (!review) {
    console.error(`No AI review for submission ${id} (only each player's best battle submission, or a practice submission they asked about, has one)`)
    process.exitCode = 1
  } else {
    const where = review.kind === 'battle' ? `battle ${review.code}` : 'practice'
    console.log(`Rewriting the ${where} review ${review._id} (${review.language}, ${review.verdict}, ${review.passed}/${review.total})`)
    console.log(`Old review: ${review.model ?? 'none'}${review.status !== 'ready' ? ` (${review.status})` : ''}`)

    const result = await writeReview(review)
    const { summary, issues, good, hint } = result.review
    console.log(`New review: ${result.model}${result.quick ? ' (Quick review: lite model)' : ''}, ${result.seconds.toFixed(1)} s\n`)
    console.log(`Summary: ${summary}\n`)
    console.log('What is good:')
    good.forEach((item) => console.log(`  + ${item}`))
    console.log('\nWhat is wrong:')
    if (issues.length) issues.forEach((item) => console.log(`  x ${item}`))
    else console.log('  (nothing)')
    console.log(`\nHint: ${hint}`)
  }
} catch (err) {
  console.error(`The review could not be written: ${err.message}`)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
