import mongoose from 'mongoose'

// Every "Submit" in a battle (not "Run"). Kept for match history, AI code review (M9)
// and plagiarism checks (M12).
const submissionSchema = new mongoose.Schema(
  {
    battle: { type: mongoose.Schema.Types.ObjectId, ref: 'Battle', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    language: { type: String, required: true },
    code: { type: String, required: true },
    verdict: { type: String, required: true },
    passed: { type: Number, required: true },
    total: { type: Number, required: true },
    // true when the server submitted the player's latest code because time ran out
    auto: { type: Boolean, default: false },
    submittedAt: { type: Date, required: true },
  },
  { timestamps: true }
)

submissionSchema.index({ battle: 1, user: 1, submittedAt: -1 })

export default mongoose.model('Submission', submissionSchema)
