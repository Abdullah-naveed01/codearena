import User from '../../models/User.js'

/*
  Plagiarism flags as sent to the host view, Results and the admin panel (M12).
  Names are looked up here; the code itself is only sent by the admin's "Compare" view.
*/
export async function describeFlags(flags) {
  const ids = [...new Set(flags.flatMap((f) => [f.userA.toString(), f.userB.toString()]))]
  const users = await User.find({ _id: { $in: ids } }).select('name')
  const names = new Map(users.map((u) => [u._id.toString(), u.name]))
  const person = (id) => ({ id: id.toString(), name: names.get(id.toString()) ?? 'Deleted user' })

  return flags.map((f) => ({
    id: f._id.toString(),
    code: f.code,
    language: f.language,
    similarity: f.similarity,
    status: f.status,
    playerA: person(f.userA),
    playerB: person(f.userB),
    createdAt: f.createdAt,
    reviewedAt: f.reviewedAt,
  }))
}
