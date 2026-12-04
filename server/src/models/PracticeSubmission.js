import mongoose from 'mongoose'

// A "Submit" in Practice Mode (M10). Kept apart from battle submissions (models/Submission.js):
// practice has no timer, no attempt limit and never changes the rating.
const practiceSubmissionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    problem: { type: mongoose.Schema.Types.ObjectId, ref: 'Problem', required: true },
    language: { type: String, required: true },
    code: { type: String, required: true },
    verdict: { type: String, required: true },
    passed: { type: Number, required: true },
    total: { type: Number, required: true },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
)

practiceSubmissionSchema.index({ user: 1, problem: 1, submittedAt: -1 })
practiceSubmissionSchema.index({ user: 1, verdict: 1 })

export default mongoose.model('PracticeSubmission', practiceSubmissionSchema)
