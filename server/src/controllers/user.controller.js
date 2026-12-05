import mongoose from 'mongoose'
import User, { AVATAR_COLORS } from '../models/User.js'
import Battle from '../models/Battle.js'
import Submission from '../models/Submission.js'
import AppError from '../utils/AppError.js'
import { computeProfile, toHistoryEntry } from '../services/profile/profileStats.js'
import { practiceProgress } from '../services/practice/practiceProgress.js'

const HISTORY_PAGE_SIZE = 10
const MAX_AVATAR_BYTES = 100 * 1024 // the browser sends a 128x128 picture, usually 5-15 KB
const LEADERBOARD_LIMIT = 500

// Load a user by the :id in the URL (404 if missing)
async function loadUser(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, 'User not found')
  const user = await User.findById(id)
  if (!user) throw new AppError(404, 'User not found')
  return user
}

// The user's ended battles, oldest first, without players' code
function endedBattlesOf(userId) {
  return Battle.find({ 'participants.user': userId, status: 'ended' })
    .select('code problem totalTests maxAttempts startedAt endedAt participants.user participants.rank participants.bestPassed participants.bestVerdict participants.bestAt participants.submissions participants.ratingBefore participants.ratingAfter participants.ratingChange')
    .sort({ endedAt: 1 })
    .lean()
}

// GET /api/users/:id  (any logged-in user)
// Profile header, stats, badges and rating history. The email is only included on your own profile.
export async function getProfile(req, res) {
  const user = await loadUser(req.params.id)
  const isMe = user._id.equals(req.user._id)

  const [battles, submissions, practice] = await Promise.all([
    endedBattlesOf(user._id),
    Submission.find({ user: user._id }).select('battle language verdict submittedAt').lean(), // battles only
    practiceProgress(user._id), // M10: problems solved in practice, by difficulty
  ])
  const { stats, badges, ratingHistory } = computeProfile({
    battles,
    submissions,
    userId: user._id.toString(),
    currentRating: user.rating,
  })

  res.json({
    user: isMe ? user.toPublic() : user.toProfile(),
    isMe,
    stats,
    badges,
    ratingHistory,
    practice,
  })
}

// GET /api/users/:id/battles?page=1  (any logged-in user)
// The battle history table, newest first, 10 per page
export async function getUserBattles(req, res) {
  const user = await loadUser(req.params.id)
  const filter = { 'participants.user': user._id, status: 'ended' }

  const total = await Battle.countDocuments(filter)
  const totalPages = Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE))
  const page = Math.min(Math.max(1, parseInt(req.query.page, 10) || 1), totalPages)

  const battles = await Battle.find(filter)
    .select('-participants.draft')
    .sort({ endedAt: -1 })
    .skip((page - 1) * HISTORY_PAGE_SIZE)
    .limit(HISTORY_PAGE_SIZE)
    .lean()

  res.json({
    battles: battles.map((b) => toHistoryEntry(b, user._id.toString())),
    page,
    totalPages,
    total,
  })
}

// GET /api/users/leaderboard  (any logged-in user)
// Everyone who plays, ranked by rating: players, plus hosts who have played at least one battle.
// Ranks are shared on equal ratings (1, 2, 2, 4), like the battle leaderboard.
export async function getLeaderboard(req, res) {
  // Battles played and wins for every user, counted in MongoDB
  const counts = await Battle.aggregate([
    { $match: { status: 'ended' } },
    {
      $project: {
        size: { $size: '$participants' },
        // How many players share first place: more than 1 means a draw, not a win
        firstPlaces: { $size: { $filter: { input: '$participants', cond: { $eq: ['$$this.rank', 1] } } } },
        participants: { user: 1, rank: 1 },
      },
    },
    { $unwind: '$participants' },
    {
      $group: {
        _id: '$participants.user',
        battles: { $sum: 1 },
        // A win: an outright #1 in a battle with at least 2 players (same rule as isWin in scoring.js)
        wins: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$participants.rank', 1] }, { $gte: ['$size', 2] }, { $eq: ['$firstPlaces', 1] }] },
              1,
              0,
            ],
          },
        },
      },
    },
  ])
  const countsById = new Map(counts.map((c) => [c._id.toString(), c]))

  const users = await User.find({
    role: { $ne: 'admin' },
    banned: { $ne: true }, // M12: banned users leave the global leaderboard
    $or: [{ role: 'player' }, { _id: { $in: counts.map((c) => c._id) } }],
  })
    .sort({ rating: -1, name: 1 })
    .limit(LEADERBOARD_LIMIT)

  const withStats = users.map((user) => {
    const { battles = 0, wins = 0 } = countsById.get(user._id.toString()) ?? {}
    return {
      ...user.toProfile(),
      battlesPlayed: battles,
      wins,
      winRate: battles ? Math.round((wins / battles) * 100) : 0,
    }
  })

  // Only players who have played get a rank. Players with no battles are "unrated":
  // listed after everyone else (by name), with rank null.
  const rated = withStats.filter((p) => p.battlesPlayed > 0)
  const unrated = withStats.filter((p) => p.battlesPlayed === 0).sort((a, b) => a.name.localeCompare(b.name))
  let rank = 0
  const ranked = rated.map((p, i) => {
    if (i === 0 || p.rating !== rated[i - 1].rating) rank = i + 1
    return { rank, ...p }
  })

  res.json({ players: [...ranked, ...unrated.map((p) => ({ rank: null, ...p }))] })
}

// Turns "data:image/png;base64,...." into { contentType, data }. Only PNG, JPEG and WebP pictures
// are accepted, and the bytes must really start like one (not just claim to).
function parseAvatarImage(dataUrl) {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(dataUrl ?? '')
  if (!match) throw new AppError(400, 'The picture must be a PNG, JPEG or WebP image')
  const data = Buffer.from(match[2], 'base64')
  if (data.length > MAX_AVATAR_BYTES) throw new AppError(400, 'The picture is too large (max 100 KB)')

  const looksLike = {
    'image/png': data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
    'image/jpeg': data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
    'image/webp': data.subarray(0, 4).toString() === 'RIFF' && data.subarray(8, 12).toString() === 'WEBP',
  }
  if (!looksLike[match[1]]) throw new AppError(400, 'The picture file is not a valid image')
  return { contentType: match[1], data }
}

// PATCH /api/users/me  { name?, avatarColor?, avatarImage? (data URL), removeAvatarImage? }
// Edit your own profile. Returns your updated account.
export async function updateMe(req, res) {
  const body = req.body ?? {}
  const user = await User.findById(req.user._id)
  const errors = {}

  if (body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (name.length < 2 || name.length > 50) errors.name = 'Name must be 2 to 50 characters'
    else user.name = name
  }
  if (body.avatarColor !== undefined) {
    if (!AVATAR_COLORS.includes(body.avatarColor)) errors.avatarColor = 'Unknown colour'
    else user.avatarColor = body.avatarColor
  }
  if (Object.keys(errors).length) throw new AppError(400, 'Please fix the highlighted fields', errors)

  if (body.avatarImage !== undefined) {
    user.avatarImage = parseAvatarImage(body.avatarImage)
    user.avatarUpdatedAt = new Date()
  } else if (body.removeAvatarImage) {
    user.avatarImage = null
    user.avatarUpdatedAt = null
  }

  await user.save()
  res.json({ user: user.toPublic() })
}

// GET /api/users/:id/avatar  (public: <img> tags cannot send the login token)
// The uploaded picture. It only shows a picture the user chose to make their avatar.
export async function getAvatar(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(404, 'No picture')
  const user = await User.findById(req.params.id).select('+avatarImage')
  if (!user?.avatarImage?.data) throw new AppError(404, 'No picture')

  res.set({
    'Content-Type': user.avatarImage.contentType,
    'X-Content-Type-Options': 'nosniff', // the browser must treat it as an image, nothing else
    'Cache-Control': 'public, max-age=86400', // the URL changes (?v=) whenever the picture does
  })
  res.send(user.avatarImage.data)
}
