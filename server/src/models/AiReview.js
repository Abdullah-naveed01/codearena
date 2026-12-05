import mongoose from 'mongoose'

export const REVIEW_KINDS = ['battle', 'practice']
export const REVIEW_STATUSES = [
  'pending', // waiting in the queue, or being written by the AI
  'ready', // done: `review` is filled in
  'failed', // the AI could not write it; the player can press "Try again"
]

/*
  An AI code review (M9) of one submission.
  - battle: one per player per battle (their best submission), made in the background when the battle ends.
  - practice: one per practice submission, when the player asks for it (at most 5 a day).
  Each review is written only once: the unique indexes stop a second one, and "Try again" only
  reuses a failed review.
*/
const reviewContentSchema = new mongoose.Schema(
  {
    summary: String, // one or two sentences
    good: [String], // what is good about the code
    issues: [String], // what is wrong (empty when Accepted)
    timeComplexity: String, // e.g. "O(n^2): two nested loops over the array"
    spaceComplexity: String,
    betterApproach: String, // the idea, in words (never the full solution)
    hint: String, // one short hint
  },
  { _id: false }
)

const aiReviewSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: REVIEW_KINDS, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Battle reviews
    battle: { type: mongoose.Schema.Types.ObjectId, ref: 'Battle', default: null },
    code: { type: String, default: null }, // the room code
    submission: { type: mongoose.Schema.Types.ObjectId, ref: 'Submission', default: null },
    // Practice reviews
    practiceSubmission: { type: mongoose.Schema.Types.ObjectId, ref: 'PracticeSubmission', default: null },

    problemId: { type: String, required: true },
    language: { type: String, required: true },
    verdict: { type: String, required: true },
    passed: { type: Number, required: true },
    total: { type: Number, required: true },

    status: { type: String, enum: REVIEW_STATUSES, default: 'pending' },
    review: { type: reviewContentSchema, default: null },
    failReason: { type: String, default: null }, // for the server logs and admins; players see a plain message
    tries: { type: Number, default: 0 }, // Gemini requests spent on this review
    model: { type: String, default: null }, // which Gemini model wrote it
    // true when a fallback (lite) model wrote it because the main model was busy or out of quota:
    // the modal shows "Quick review (lite model)"
    quick: { type: Boolean, default: false },
    generatedAt: { type: Date, default: null },
  },
  { timestamps: true }
)

// One review per player per battle, and one per practice submission
aiReviewSchema.index({ battle: 1, user: 1 }, { unique: true, partialFilterExpression: { kind: 'battle' } })
aiReviewSchema.index({ practiceSubmission: 1 }, { unique: true, partialFilterExpression: { kind: 'practice' } })
aiReviewSchema.index({ user: 1, kind: 1, createdAt: -1 }) // the practice daily limit
aiReviewSchema.index({ status: 1, createdAt: 1 }) // pending reviews after a restart

// What a viewer gets: no failReason (it can contain API details), and the review only when ready
aiReviewSchema.methods.toPublic = function () {
  return {
    id: this._id.toString(),
    kind: this.kind,
    code: this.code,
    userId: this.user.toString(),
    practiceSubmissionId: this.practiceSubmission?.toString() ?? null,
    language: this.language,
    verdict: this.verdict,
    passed: this.passed,
    total: this.total,
    status: this.status,
    review: this.status === 'ready' ? this.review : null,
    quick: this.status === 'ready' && this.quick,
    generatedAt: this.generatedAt,
  }
}

export default mongoose.model('AiReview', aiReviewSchema, 'aiReviews')
