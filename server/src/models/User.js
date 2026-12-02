import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'

export const ROLES = ['admin', 'host', 'player']

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 50 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // select: false means the hash is never returned unless we ask for it explicitly
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: ROLES, default: 'player' },
    rating: { type: Number, default: 1200 },
  },
  { timestamps: true } // adds createdAt and updatedAt
)

// Hash the password whenever it is set or changed
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, 10)
})

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password)
}

// The shape sent to the client: never includes the password
userSchema.methods.toPublic = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    rating: this.rating,
    createdAt: this.createdAt,
  }
}

export default mongoose.model('User', userSchema)
