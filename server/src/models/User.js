import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'

export const ROLES = ['admin', 'host', 'player']

// Background colours for the default (initials) avatar. The client maps each name to a colour.
export const AVATAR_COLORS = ['indigo', 'sky', 'emerald', 'amber', 'rose', 'violet', 'teal', 'orange']

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 50 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // select: false means the hash is never returned unless we ask for it explicitly
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: ROLES, default: 'player' },
    rating: { type: Number, default: 1200 },

    // Profile picture (M2). null colour = picked from the user id, so it never changes on its own.
    avatarColor: { type: String, enum: [...AVATAR_COLORS, null], default: null },
    // An uploaded picture (small: the browser resizes it to 128x128). select: false keeps it out of
    // normal queries; it is served on its own URL, GET /api/users/:id/avatar.
    avatarImage: {
      type: new mongoose.Schema({ data: Buffer, contentType: String }, { _id: false }),
      default: null,
      select: false,
    },
    avatarUpdatedAt: { type: Date, default: null }, // set while there is an uploaded picture

    // M12: an admin can ban a user. A banned user cannot log in, use the API or connect a socket.
    banned: { type: Boolean, default: false },
    bannedAt: { type: Date, default: null },
    banReason: { type: String, default: null, maxlength: 200 },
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

// The URL of the uploaded picture, or null. ?v= changes with every upload, so browsers never show an old one.
userSchema.methods.avatarUrl = function () {
  return this.avatarUpdatedAt ? `/api/users/${this._id}/avatar?v=${this.avatarUpdatedAt.getTime()}` : null
}

// What anyone may see about a user (profiles, leaderboards). Never the email or the password.
userSchema.methods.toProfile = function () {
  return {
    id: this._id,
    name: this.name,
    role: this.role,
    rating: this.rating,
    avatarColor: this.avatarColor,
    avatarUrl: this.avatarUrl(),
    createdAt: this.createdAt,
  }
}

// The logged-in user's own account: the profile plus their email. Never the password.
userSchema.methods.toPublic = function () {
  return { ...this.toProfile(), email: this.email }
}

// What the admin panel shows (M12): the account plus its ban status
userSchema.methods.toAdmin = function () {
  return { ...this.toPublic(), banned: this.banned, bannedAt: this.bannedAt, banReason: this.banReason }
}

// The message a banned user gets on login, on every request and on every open page
userSchema.methods.banMessage = function () {
  const reason = (this.banReason || 'No reason given').replace(/[.s]+$/, '')
  return `Your account has been banned. Reason: ${reason}. Contact the admin.`
}

export default mongoose.model('User', userSchema)
