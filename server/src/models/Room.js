import mongoose from 'mongoose'

export const DIFFICULTIES = ['easy', 'medium', 'hard']
export const LANGUAGES = ['javascript', 'python', 'cpp']
export const ROOM_STATUSES = ['waiting', 'live', 'ended']

const settingsSchema = new mongoose.Schema(
  {
    topic: { type: String, trim: true, maxlength: 100, default: 'Any' },
    difficulty: { type: String, enum: DIFFICULTIES, default: 'medium' },
    timeLimit: { type: Number, min: 5, max: 120, default: 30 }, // minutes
    maxPlayers: { type: Number, min: 2, max: 50, default: 10 },
    maxAttempts: { type: Number, min: 1, max: 10, default: 3 }, // Submit attempts per player (Run is free)
    languages: {
      type: [{ type: String, enum: LANGUAGES }],
      default: () => [...LANGUAGES],
    },
  },
  { _id: false }
)

const roomSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true },
    host: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    settings: { type: settingsSchema, default: () => ({}) },
    // The host is not counted here: players are the people who compete
    players: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // Players removed by the host; they cannot rejoin this room
    kickedPlayers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    status: { type: String, enum: ROOM_STATUSES, default: 'waiting' },
    // Set when the host starts the battle. endsAt = startedAt + time limit.
    startedAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    // M4: the problem the host is looking at in the preview, and the one the battle uses once started
    previewProblem: { type: mongoose.Schema.Types.ObjectId, ref: 'Problem', default: null },
    previewNotice: { type: String, default: null }, // set when the AI failed and a saved problem was picked
    problem: { type: mongoose.Schema.Types.ObjectId, ref: 'Problem', default: null },
  },
  { timestamps: true }
)

roomSchema.methods.isHost = function (userId) {
  return this.host._id.toString() === userId.toString()
}

roomSchema.methods.hasPlayer = function (userId) {
  return this.players.some((p) => p._id.toString() === userId.toString())
}

// The shape sent to the client. Call after populating host and players.
// onlineIds: a Set of user ids that currently have the lobby open.
roomSchema.methods.toPublic = function (onlineIds = new Set()) {
  const person = (u) => ({
    id: u._id.toString(),
    name: u.name,
    rating: u.rating,
    online: onlineIds.has(u._id.toString()),
  })
  return {
    code: this.code,
    host: person(this.host),
    settings: this.settings,
    players: this.players.map(person),
    status: this.status,
    startedAt: this.startedAt,
    endsAt: this.endsAt,
    // The server's clock right now, so the client can correct for its own clock being off
    serverTime: new Date(),
    createdAt: this.createdAt,
  }
}

export default mongoose.model('Room', roomSchema)
