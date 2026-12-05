import mongoose from 'mongoose'
import { DIFFICULTIES } from './Room.js'

/*
  A coding problem (M4). Every problem the AI generates is saved here, so it can be reused later
  (Practice Mode, or as a fallback when the AI fails). The built-in sample problem is saved here too.

  hiddenTests and referenceSolution are marked `select: false`: a normal query leaves them out,
  and code that really needs them (the judge) must ask for them with .select('+hiddenTests').
  They must never be sent to the browser: use toPublicProblem() (problems/index.js) for that.
*/

const exampleSchema = new mongoose.Schema(
  {
    input: { type: String, required: true },
    output: { type: String, required: true },
    explanation: { type: String, default: '' },
  },
  { _id: false }
)

const testSchema = new mongoose.Schema(
  {
    input: { type: String, required: true },
    output: { type: String, required: true }, // worked out by running the reference solution
  },
  { _id: false }
)

const problemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    difficulty: { type: String, enum: DIFFICULTIES, required: true },
    topic: { type: String, default: 'Any' }, // the room topic it was generated for
    description: { type: [String], required: true }, // paragraphs
    inputFormat: { type: String, required: true },
    outputFormat: { type: String, required: true },
    examples: { type: [exampleSchema], required: true },
    hiddenTests: { type: [testSchema], select: false },
    // The AI's own solution, used to compute the expected outputs. Server only.
    referenceSolution: {
      type: new mongoose.Schema({ language: String, code: String }, { _id: false }),
      select: false,
    },
    starterCode: {
      javascript: { type: String, default: '' },
      python: { type: String, default: '' },
      cpp: { type: String, default: '' },
    },

    source: { type: String, enum: ['ai', 'builtin'], default: 'ai' },
    slug: { type: String, unique: true, sparse: true }, // only for built-in problems
    aiModel: { type: String, default: null }, // which Gemini model wrote it
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // the host
    timesUsed: { type: Number, default: 0 }, // battles that used it
    // Ready pool (services/problems/problemPool.js): a checked AI problem nobody has seen yet, kept for the
    // next room that asks for an AI problem. Hidden from Practice until a room takes it out of the pool.
    inPool: { type: Boolean, default: false },
    // M12: picked by an admin; shown first (with a star) in Practice
    featured: { type: Boolean, default: false },
  },
  { timestamps: true }
)

problemSchema.index({ source: 1, difficulty: 1, topic: 1 })
problemSchema.index({ inPool: 1, difficulty: 1 })

export default mongoose.model('Problem', problemSchema)
