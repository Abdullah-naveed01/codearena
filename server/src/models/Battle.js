import mongoose from 'mongoose'

export const BATTLE_STATUSES = [
  'live', // players are coding
  'finishing', // time is up: judging the last submissions, then ranking
  'ended', // final ranks and rating changes are saved
]

// One player in the battle: their best submission, their latest code, and (at the end) rank and rating change
const participantSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true }, // copied, so results still show it if the user is renamed

    // Best submission so far: most tests passed, and the earliest one among equals
    bestPassed: { type: Number, default: 0 },
    bestVerdict: { type: String, default: null }, // null = has not submitted yet
    bestAt: { type: Date, default: null },
    bestLanguage: { type: String, default: null },
    submissions: { type: Number, default: 0 }, // Submit attempts used (counted when judging starts)

    // The code in the player's editor (sent over Socket.io every few seconds).
    // Used to auto-submit when time runs out, and to restore the code on another device.
    // Never sent to other players.
    draft: {
      language: { type: String, default: null },
      code: { type: String, default: '' },
      savedAt: { type: Date, default: null },
    },

    // The battle ended before the judge could judge this player's final code (judge slow or down).
    // No attempt was used for it; Results shows "Not judged (judge unavailable)".
    notJudged: { type: Boolean, default: false },

    // Filled in when the battle ends
    rank: { type: Number, default: null },
    ratingBefore: { type: Number, default: null },
    ratingAfter: { type: Number, default: null },
    ratingChange: { type: Number, default: null },
  },
  { _id: false }
)

const battleSchema = new mongoose.Schema(
  {
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, unique: true },
    code: { type: String, required: true, unique: true }, // the room code
    host: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    problem: {
      id: String,
      title: String,
    },
    totalTests: { type: Number, required: true },
    maxAttempts: { type: Number, default: 3 }, // copied from the room settings at the start
    startedAt: { type: Date, required: true },
    endsAt: { type: Date, required: true }, // moved earlier if the host ends the battle early
    endedAt: { type: Date, default: null },
    endReason: { type: String, enum: ['time_up', 'host_ended', 'all_finished', null], default: null },
    status: { type: String, enum: BATTLE_STATUSES, default: 'live' },
    // M12: when the plagiarism check ran (it runs once the battle has ended)
    plagiarismCheckedAt: { type: Date, default: null },
    participants: [participantSchema],
  },
  { timestamps: true }
)

battleSchema.index({ 'participants.user': 1, status: 1 })

battleSchema.methods.findParticipant = function (userId) {
  return this.participants.find((p) => p.user.toString() === userId.toString())
}

export default mongoose.model('Battle', battleSchema)
