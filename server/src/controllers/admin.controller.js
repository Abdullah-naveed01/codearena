import User from '../models/User.js'

// GET /api/admin/users: list all users (admin only)
export async function listUsers(req, res) {
  const users = await User.find().sort({ createdAt: -1 })
  res.json({ users: users.map((u) => u.toPublic()) })
}
