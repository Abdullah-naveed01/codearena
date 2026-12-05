import { Link, NavLink, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import Avatar from './Avatar.jsx'

const linkClass = ({ isActive }) =>
  `px-3 py-2 rounded-md text-sm font-medium ${
    isActive ? 'text-white bg-slate-700' : 'text-slate-300 hover:text-white'
  }`

export default function Navbar() {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <nav className="bg-slate-800 border-b border-slate-700">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link to="/" className="text-xl font-bold text-white">
          Code<span className="text-indigo-400">Arena</span>
        </Link>

        {!loading && (
          <div className="flex items-center gap-2">
            {user ? (
              <>
                {/* M12: admins manage the platform and do not play: the admin panel replaces the dashboard */}
                {user.role === 'admin' ? (
                  <NavLink to="/admin" className={linkClass}>
                    Admin
                  </NavLink>
                ) : (
                  <NavLink to="/dashboard" className={linkClass}>
                    Dashboard
                  </NavLink>
                )}
                <NavLink to="/practice" className={linkClass}>
                  Practice
                </NavLink>
                <NavLink to="/leaderboard" className={linkClass}>
                  Leaderboard
                </NavLink>
                {/* M11: the teacher's own battles and class analytics */}
                {user.role === 'host' && (
                  <>
                    <NavLink to="/my-rooms" className={linkClass}>
                      My Rooms
                    </NavLink>
                    <NavLink to="/analytics" className={linkClass}>
                      Analytics
                    </NavLink>
                  </>
                )}
                <NavLink to={`/profile/${user.id}`} className={(state) => `${linkClass(state)} flex items-center gap-2`}>
                  <Avatar user={user} size="sm" />
                  Profile
                </NavLink>
                <button
                  onClick={handleLogout}
                  className="px-3 py-2 rounded-md text-sm font-medium bg-red-600 hover:bg-red-500 text-white"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={linkClass}>
                  Login
                </NavLink>
                <Link
                  to="/signup"
                  className="px-3 py-2 rounded-md text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </nav>
  )
}
