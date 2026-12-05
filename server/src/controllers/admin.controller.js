import mongoose from 'mongoose'
import ActivityLog from '../models/ActivityLog.js'
import Battle from '../models/Battle.js'
import PlagiarismFlag from '../models/PlagiarismFlag.js'
import PracticeSubmission from '../models/PracticeSubmission.js'
import Problem from '../models/Problem.js'
import Submission from '../models/Submission.js'
import User, { ROLES } from '../models/User.js'
import AppError from '../utils/AppError.js'
import { userChannel } from '../sockets/lobby.js'

/*
  Admin panel (M12): users and system stats. Every route needs an admin (see admin.routes.js).
  Problems: adminProblems.controller.js. Reports and flags: adminReports.controller.js.
*/

export const ADMIN_PAGE_SIZE = 20
const STATS_DAYS = 30

// ?page= as a whole number from 1
export function pageFrom(query) {
  const page = Number.parseInt(query.page, 10)
  return Number.isInteger(page) && page > 0 ? page : 1
}

// Text typed in a search box, safe to use inside a MongoDB regex
export function searchRegex(text) {
  const words = typeof text === 'string' ? text.trim().slice(0, 100) : ''
  return words ? { $regex: words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } : null
}

async function loadUser(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, 'User not found')
  const user = await User.findById(id)
  if (!user) throw new AppError(404, 'User not found')
  return user
}

/* ---------- Users ---------- */

// GET /api/admin/users?search=&role=&status=active|banned&page=
// Search matches the name or email. 20 per page, newest first.
export async function listUsers(req, res) {
  const filter = {}
  const search = searchRegex(req.query.search)
  if (search) filter.$or = [{ name: search }, { email: search }]
  if (ROLES.includes(req.query.role)) filter.role = req.query.role
  if (req.query.status === 'banned') filter.banned = true
  if (req.query.status === 'active') filter.banned = { $ne: true }

  const page = pageFrom(req.query)
  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * ADMIN_PAGE_SIZE)
      .limit(ADMIN_PAGE_SIZE),
  ])
  res.json({
    users: users.map((u) => u.toAdmin()),
    page,
    pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    total,
  })
}

// PATCH /api/admin/users/:id/role  { role: 'player' | 'host' | 'admin' }
export async function changeRole(req, res) {
  const user = await loadUser(req.params.id)
  const role = req.body?.role
  if (!ROLES.includes(role)) throw new AppError(400, `Role must be one of: ${ROLES.join(', ')}`)
  if (user._id.equals(req.user._id)) throw new AppError(400, 'You cannot change your own role')

  user.role = role
  await user.save()
  res.json({ user: user.toAdmin() })
}

// Time for account:banned to reach the user's pages before their sockets are closed
const BAN_DISCONNECT_DELAY_MS = 1000

// POST /api/admin/users/:id/ban  { reason? }
// The user is logged out everywhere at once: every open page gets account:banned (and logs out),
// and every later request, login and socket connection is refused.
export async function banUser(req, res) {
  const user = await loadUser(req.params.id)
  if (user._id.equals(req.user._id)) throw new AppError(400, 'You cannot ban yourself')
  if (user.role === 'admin') throw new AppError(400, 'Admins cannot be banned. Change their role first.')

  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : ''
  user.banned = true
  user.bannedAt = new Date()
  user.banReason = reason || null
  await user.save()

  // Tell every open page (each joined user:<id> on connect), then close the connections.
  // Reconnecting fails while they are banned.
  const io = req.app.get('io')
  const channel = userChannel(user._id.toString())
  io.to(channel).emit('account:banned', { message: user.banMessage() })
  setTimeout(() => io.in(channel).disconnectSockets(true), BAN_DISCONNECT_DELAY_MS)
  res.json({ user: user.toAdmin() })
}

// POST /api/admin/users/:id/unban
export async function unbanUser(req, res) {
  const user = await loadUser(req.params.id)
  user.banned = false
  user.bannedAt = null
  user.banReason = null
  await user.save()
  res.json({ user: user.toAdmin() })
}

/* ---------- System stats ---------- */

// The last `days` days as 'YYYY-MM-DD' (UTC), oldest first
function lastDays(days) {
  const today = new Date()
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (days - 1 - i)))
    return d.toISOString().slice(0, 10)
  })
}

// GET /api/admin/stats
// Totals for the overview cards, and battles started per day for the last 30 days (UTC days, zeros included)
export async function getStats(req, res) {
  const days = lastDays(STATS_DAYS)
  const [
    usersByRole,
    banned,
    battlesByStatus,
    battleSubmissions,
    practiceSubmissions,
    problemsBySource,
    inPool,
    featured,
    openFlags,
    activityEvents,
    perDay,
  ] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    User.countDocuments({ banned: true }),
    Battle.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Submission.countDocuments(),
    PracticeSubmission.countDocuments(),
    Problem.aggregate([{ $group: { _id: '$source', count: { $sum: 1 } } }]),
    Problem.countDocuments({ inPool: true }),
    Problem.countDocuments({ featured: true }),
    PlagiarismFlag.countDocuments({ status: 'open' }),
    ActivityLog.countDocuments(),
    Battle.aggregate([
      { $match: { startedAt: { $gte: new Date(`${days[0]}T00:00:00Z`) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$startedAt' } }, count: { $sum: 1 } } },
    ]),
  ])

  const countOf = (rows, key) => rows.find((r) => r._id === key)?.count ?? 0
  const sum = (rows) => rows.reduce((total, r) => total + r.count, 0)
  const perDayMap = new Map(perDay.map((d) => [d._id, d.count]))

  res.json({
    users: {
      total: sum(usersByRole),
      players: countOf(usersByRole, 'player'),
      hosts: countOf(usersByRole, 'host'),
      admins: countOf(usersByRole, 'admin'),
      banned,
    },
    battles: {
      total: sum(battlesByStatus),
      ended: countOf(battlesByStatus, 'ended'),
      running: countOf(battlesByStatus, 'live') + countOf(battlesByStatus, 'finishing'),
    },
    submissions: { total: battleSubmissions + practiceSubmissions, battle: battleSubmissions, practice: practiceSubmissions },
    problems: {
      total: sum(problemsBySource),
      ai: countOf(problemsBySource, 'ai'),
      builtin: countOf(problemsBySource, 'builtin'),
      inPool,
      featured,
    },
    flags: { openPlagiarism: openFlags, activityEvents },
    battlesPerDay: days.map((date) => ({ date, battles: perDayMap.get(date) ?? 0 })),
  })
}
