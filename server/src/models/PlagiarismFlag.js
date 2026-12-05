import mongoose from 'mongoose'

/*
  Anti-cheat (M12): two players of the same battle whose submissions are suspiciously similar.
  Made by the plagiarism check that runs when a battle ends (services/anticheat/plagiarismCheck.js).
  One flag per pair of players per battle: the most similar pair of their submissions.
  An admin reviews it: open -> confirmed (cheating) or dismissed (false alarm).
*/
export const FLAG_STATUSES = ['open', 'confirmed', 'dismissed']

const plagiarismFlagSchema = new mongoose.Schema(
  {
    battle: { type: mongoose.Schema.Types.ObjectId, ref: 'Battle', required: true },
    code: { type: String, required: true }, // room code
    // The two players, userA < userB (sorted ids), so a pair is always stored the same way
    userA: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userB: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    submissionA: { type: mongoose.Schema.Types.ObjectId, ref: 'Submission', required: true },
    submissionB: { type: mongoose.Schema.Types.ObjectId, ref: 'Submission', required: true },
    language: { type: String, required: true },
    similarity: { type: Number, required: true }, // 0-100 (%)
    status: { type: String, enum: FLAG_STATUSES, default: 'open' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
)

plagiarismFlagSchema.index({ battle: 1, userA: 1, userB: 1 }, { unique: true })
plagiarismFlagSchema.index({ status: 1, createdAt: -1 })

export default mongoose.model('PlagiarismFlag', plagiarismFlagSchema)
