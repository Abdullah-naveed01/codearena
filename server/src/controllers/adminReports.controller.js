import mongoose from 'mongoose'
import ActivityLog from '../models/ActivityLog.js'
import Battle from '../models/Battle.js'
import PlagiarismFlag, { FLAG_STATUSES } from '../models/PlagiarismFlag.js'
import Submission from '../models/Submission.js'
import User from '../models/User.js'
import AppError from '../utils/AppError.js'
import { describeFlags } from '../services/anticheat/flags.js'
import { ADMIN_PAGE_SIZE, pageFrom } from './admin.controller.js'

/*
  Admin panel (M12): reports and flags.
  - Suspicious activity: tab switches, window blurs and pastes, one row per player per battle.
    The event-by-event timeline comes from GET /api/rooms/:code/anticheat?userId= (admins may use it too).
  - Plagiarism flags: pairs of players with similar code, to be confirmed or dismissed.
*/

const countType = (type) => ({ $sum: { $cond: [{ $eq: ['$type', type] }, 1, 0] } })

// Battle titles and user names for a list of ids
async function lookups(battleIds, userIds) {
  const [battles, users] = await Promise.all([
    Battle.find({ _id: { $in: battleIds } }).select('code problem.title status startedAt').lean(),
    User.find({ _id: { $in: userIds } }).select('name').lean(),
  ])
  return {
    battleOf: new Map(battles.map((b) => [b._id.toString(), b])),
    nameOf: new Map(users.map((u) => [u._id.toString(), u.name])),
  }
}

// GET /api/admin/flags/activity?min=&page=
// One row per player per battle with suspicious events, most recent first.
// min: only rows with at least this many events (default 1).
export async function listActivity(req, res) {
  const min = Math.max(1, Number.parseInt(req.query.min, 10) || 1)
  const page = pageFrom(req.query)

  const [result] = await ActivityLog.aggregate([
    {
      $group: {
        _id: { battle: '$battle', user: '$user' },
        code: { $first: '$code' },
        total: { $sum: 1 },
        tab_switch: countType('tab_switch'),
        window_blur: countType('window_blur'),
        paste: countType('paste'),
        pastedChars: { $sum: { $ifNull: ['$chars', 0] } },
        firstAt: { $min: '$at' },
        lastAt: { $max: '$at' },
      },
    },
    { $match: { total: { $gte: min } } },
    { $sort: { lastAt: -1 } },
    {
      $facet: {
        rows: [{ $skip: (page - 1) * ADMIN_PAGE_SIZE }, { $limit: ADMIN_PAGE_SIZE }],
        count: [{ $count: 'total' }],
      },
    },
  ])
  const total = result.count[0]?.total ?? 0
  const { battleOf, nameOf } = await lookups(
    result.rows.map((r) => r._id.battle),
    result.rows.map((r) => r._id.user)
  )

  res.json({
    rows: result.rows.map((r) => {
      const battle = battleOf.get(r._id.battle.toString())
      return {
        code: r.code,
        problemTitle: battle?.problem?.title ?? '—',
        battleStatus: battle?.status ?? null,
        userId: r._id.user.toString(),
        name: nameOf.get(r._id.user.toString()) ?? 'Deleted user',
        counts: { total: r.total, tab_switch: r.tab_switch, window_blur: r.window_blur, paste: r.paste },
        pastedChars: r.pastedChars,
        firstAt: r.firstAt,
        lastAt: r.lastAt,
      }
    }),
    page,
    pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    total,
  })
}

// GET /api/admin/flags/plagiarism?status=open|confirmed|dismissed|all&page=
// Most similar first (open flags are the default view).
export async function listPlagiarism(req, res) {
  const status = req.query.status === 'all' ? null : FLAG_STATUSES.includes(req.query.status) ? req.query.status : 'open'
  const filter = status ? { status } : {}
  const page = pageFrom(req.query)

  const [total, flags] = await Promise.all([
    PlagiarismFlag.countDocuments(filter),
    PlagiarismFlag.find(filter)
      .sort({ createdAt: -1, similarity: -1 })
      .skip((page - 1) * ADMIN_PAGE_SIZE)
      .limit(ADMIN_PAGE_SIZE)
      .lean(),
  ])
  const described = await describeFlags(flags)
  const { battleOf } = await lookups(flags.map((f) => f.battle), [])

  res.json({
    flags: described.map((f, i) => ({ ...f, problemTitle: battleOf.get(flags[i].battle.toString())?.problem?.title ?? '—' })),
    page,
    pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    total,
  })
}

async function loadFlag(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, 'Flag not found')
  const flag = await PlagiarismFlag.findById(id).lean()
  if (!flag) throw new AppError(404, 'Flag not found')
  return flag
}

// GET /api/admin/flags/plagiarism/:id
// The flag with both submissions' code, for the side-by-side comparison
export async function getPlagiarismFlag(req, res) {
  const flag = await loadFlag(req.params.id)
  const [[described], submissions, battle] = await Promise.all([
    describeFlags([flag]),
    Submission.find({ _id: { $in: [flag.submissionA, flag.submissionB] } })
      .select('language code verdict passed total submittedAt auto')
      .lean(),
    Battle.findById(flag.battle).select('problem.title').lean(),
  ])
  const submission = (id) => {
    const s = submissions.find((x) => x._id.equals(id))
    return s
      ? { language: s.language, code: s.code, verdict: s.verdict, passed: s.passed, total: s.total, submittedAt: s.submittedAt, auto: s.auto }
      : null
  }
  res.json({
    flag: { ...described, problemTitle: battle?.problem?.title ?? '—' },
    submissionA: submission(flag.submissionA),
    submissionB: submission(flag.submissionB),
  })
}

// PATCH /api/admin/flags/plagiarism/:id  { status: 'open' | 'confirmed' | 'dismissed' }
export async function reviewPlagiarismFlag(req, res) {
  const flag = await loadFlag(req.params.id)
  const status = req.body?.status
  if (!FLAG_STATUSES.includes(status)) throw new AppError(400, `Status must be one of: ${FLAG_STATUSES.join(', ')}`)

  const reviewed = status === 'open' ? { reviewedBy: null, reviewedAt: null } : { reviewedBy: req.user._id, reviewedAt: new Date() }
  await PlagiarismFlag.updateOne({ _id: flag._id }, { status, ...reviewed })
  res.json({ id: flag._id.toString(), status })
}
