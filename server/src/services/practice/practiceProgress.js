import Problem from '../../models/Problem.js'
import PracticeSubmission from '../../models/PracticeSubmission.js'

/*
  Practice progress for a profile: problems solved in practice, by difficulty, out of the problems
  in the bank. { solved: { easy, medium, hard }, total: { easy, medium, hard }, submissions }
*/
export async function practiceProgress(userId) {
  const [solvedIds, totals, submissions] = await Promise.all([
    PracticeSubmission.distinct('problem', { user: userId, verdict: 'accepted' }),
    Problem.aggregate([{ $match: { inPool: { $ne: true } } }, { $group: { _id: '$difficulty', count: { $sum: 1 } } }]),
    PracticeSubmission.countDocuments({ user: userId }),
  ])
  const solvedProblems = await Problem.find({ _id: { $in: solvedIds } }).select('difficulty').lean()

  const empty = () => ({ easy: 0, medium: 0, hard: 0 })
  const solved = empty()
  for (const p of solvedProblems) solved[p.difficulty] += 1
  const total = empty()
  for (const t of totals) if (t._id in total) total[t._id] = t.count
  return { solved, total, submissions }
}
