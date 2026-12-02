import { useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'

const ROLE_LABELS = { admin: 'Admin', host: 'Host', player: 'Player' }

export default function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-16">
      <div className="bg-slate-800 rounded-xl p-8 shadow-lg">
        <h1 className="text-3xl font-bold text-white">Welcome, {user.name}</h1>
        <p className="text-slate-400 mt-1">{user.email}</p>

        <div className="mt-6 flex gap-4">
          <div className="flex-1 rounded-lg bg-slate-900 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Role</p>
            <p className="text-lg font-semibold text-white">{ROLE_LABELS[user.role]}</p>
          </div>
          <div className="flex-1 rounded-lg bg-slate-900 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Rating</p>
            <p className="text-lg font-semibold text-indigo-400">{user.rating}</p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="mt-8 rounded-md bg-red-600 hover:bg-red-500 px-4 py-2 font-medium text-white"
        >
          Logout
        </button>
      </div>
    </div>
  )
}
