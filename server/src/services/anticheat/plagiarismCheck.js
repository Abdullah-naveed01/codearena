import mongoose from 'mongoose'
import Battle from '../../models/Battle.js'
import PlagiarismFlag from '../../models/PlagiarismFlag.js'
import Problem from '../../models/Problem.js'
import Submission from '../../models/Submission.js'
import { SAMPLE_PROBLEM } from '../../problems/sampleProblem.js'
import { findSimilarPairs } from './plagiarism.js'

// The starter code players began with (the old sample problem uses its slug as id)
async function starterCodeOf(problemId) {
  if (!mongoose.isValidObjectId(problemId)) return SAMPLE_PROBLEM.starterCode
  const problem = await Problem.findById(problemId).select('starterCode').lean()
  return problem?.starterCode ?? {}
}

/*
  Runs the plagiarism check on one ended battle: compares every submission (kicked players' too)
  with every other player's, and saves a PlagiarismFlag for each pair at or above 80% similarity.
  Safe to run again: a pair keeps its flag (and its review status); only the similarity is updated.
  Returns the number of flagged pairs.
*/
export async function checkBattlePlagiarism(battleId) {
  const battle = await Battle.findById(battleId).select('code problem status')
  if (!battle || battle.status !== 'ended') return 0

  const [submissions, starterCode] = await Promise.all([
    Submission.find({ battle: battle._id }).select('user language code').lean(),
    starterCodeOf(battle.problem?.id),
  ])
  const pairs = findSimilarPairs(
    submissions.map((s) => ({ id: s._id.toString(), userId: s.user.toString(), language: s.language, code: s.code })),
    starterCode
  )

  if (pairs.length) {
    await PlagiarismFlag.bulkWrite(
      pairs.map((p) => ({
        updateOne: {
          filter: { battle: battle._id, userA: p.userA, userB: p.userB },
          update: {
            $set: { submissionA: p.submissionA, submissionB: p.submissionB, language: p.language, similarity: p.similarity },
            $setOnInsert: { code: battle.code, status: 'open' },
          },
          upsert: true,
        },
      }))
    )
  }
  await Battle.updateOne({ _id: battle._id }, { plagiarismCheckedAt: new Date() })
  if (pairs.length) console.log(`[plagiarism] battle ${battle.code}: ${pairs.length} similar pair(s) flagged`)
  return pairs.length
}

// After a restart: check battles that ended recently but missed their check (e.g. the server stopped)
export async function checkMissedBattles({ since = new Date(Date.now() - 24 * 60 * 60 * 1000) } = {}) {
  const battles = await Battle.find({ status: 'ended', plagiarismCheckedAt: null, endedAt: { $gt: since } }).select('_id')
  for (const b of battles) await checkBattlePlagiarism(b._id)
  return battles.length
}
