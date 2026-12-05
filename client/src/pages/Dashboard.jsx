import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'
import api, { parseApiError } from '../api/client.js'
import { getSocket } from '../socket/socket.js'
import { ROOM_CODE_REGEX } from '../constants/rooms.js'
import { formatRatingChange, ratingChangeColor } from '../utils/format.js'

const ROLE_LABELS = { admin: 'Admin', host: 'Host', player: 'Player' }

// Admins do not play (M12): their home page is the admin panel
export default function Dashboard() {
  const { user } = useAuth()
  if (user.role === 'admin') return <Navigate to="/admin" replace />
  return <PlayerDashboard />
}

// Join a room, create one (hosts), rejoin a running battle, recent results
function PlayerDashboard() {
  const { user, logout, refreshUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // A message passed from another page, e.g. "You were removed from room ABC123"
  const notice = location.state?.notice

  const [code, setCode] = useState('')
  const [joinError, setJoinError] = useState('')
  const [joining, setJoining] = useState(false)
  // { active: { code, asHost } | null, recent: [...] } from GET /battles/mine
  const [battles, setBattles] = useState(null)
  // { code, live }: a host let this user back into a room they were removed from (M11)
  const [allowedBack, setAllowedBack] = useState(null)

  // Fresh rating, a battle to rejoin, and recent results
  const loadBattles = useCallback(() => {
    api
      .get('/battles/mine')
      .then((res) => setBattles(res.data))
      .catch(() => setBattles({ active: null, recent: [] }))
  }, [])
  useEffect(() => {
    refreshUser()
    loadBattles()
  }, [refreshUser, loadBattles])

  // "Allow back": during a battle the "battle in progress" box appears with a Rejoin button;
  // for a waiting room a link to join it again
  useEffect(() => {
    const socket = getSocket()
    const onAllowedBack = (p) => {
      setAllowedBack(p)
      if (p.live) loadBattles()
    }
    socket.on('room:allowed_back', onAllowedBack)
    return () => socket.off('room:allowed_back', onAllowedBack)
  }, [loadBattles])
  const lastChange = battles?.recent[0]?.ratingChange

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleJoin = async (e) => {
    e.preventDefault()
    const clean = code.trim().toUpperCase()
    if (!ROOM_CODE_REGEX.test(clean)) {
      setJoinError('Room codes are 6 letters or numbers')
      return
    }
    setJoinError('')
    setJoining(true)
    try {
      const res = await api.post('/rooms/join', { code: clean })
      navigate(`/rooms/${res.data.room.code}`)
    } catch (err) {
      setJoinError(parseApiError(err).message)
    } finally {
      setJoining(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
      {allowedBack && !allowedBack.live && (
        <div className="rounded-xl bg-green-500/10 border border-green-500/40 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <p className="text-green-300">
            The host let you back into room <span className="font-mono text-white">{allowedBack.code}</span>.
          </p>
          <Link
            to={`/rooms/${allowedBack.code}`}
            className="rounded-md bg-green-600 hover:bg-green-500 px-5 py-2 font-medium text-white"
          >
            Join again
          </Link>
        </div>
      )}

      {notice && !allowedBack && (
        <div className="rounded-md bg-yellow-500/15 border border-yellow-500/40 px-4 py-3 text-yellow-200">
          {notice}
        </div>
      )}

      {battles?.active && (
        <div className="rounded-xl bg-green-500/10 border border-green-500/40 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-green-300">You have a battle in progress</p>
            <p className="text-sm text-slate-400">
              Room <span className="font-mono text-white">{battles.active.code}</span>
              {battles.active.asHost ? ' (you are the host)' : ': your code and score are saved.'}
            </p>
          </div>
          <Link
            to={`/rooms/${battles.active.code}/${battles.active.asHost ? 'host' : 'battle'}`}
            className="rounded-md bg-green-600 hover:bg-green-500 px-5 py-2 font-medium text-white"
          >
            Rejoin
          </Link>
        </div>
      )}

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
            <p className="text-lg font-semibold text-indigo-400">
              {user.rating}
              {lastChange !== undefined && (
                <span
                  className={`ml-2 text-sm ${ratingChangeColor(lastChange)}`}
                  title="Change after your last battle"
                >
                  {formatRatingChange(lastChange)}
                </span>
              )}
            </p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="mt-6 rounded-md bg-red-600 hover:bg-red-500 px-4 py-2 font-medium text-white"
        >
          Logout
        </button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {user.role === 'host' && (
          <div className="bg-slate-800 rounded-xl p-6 shadow-lg flex flex-col">
            <h2 className="text-xl font-semibold text-white">Host a battle</h2>
            <p className="text-slate-400 text-sm mt-1 flex-1">
              Create a room, pick the settings and share the code with your players.
            </p>
            <Link
              to="/rooms/new"
              className="mt-4 text-center rounded-md bg-indigo-600 hover:bg-indigo-500 px-4 py-2 font-medium text-white"
            >
              Create Room
            </Link>
            <div className="mt-3 flex gap-4 text-sm">
              <Link to="/my-rooms" className="text-indigo-400 hover:underline">
                My Rooms
              </Link>
              <Link to="/analytics" className="text-indigo-400 hover:underline">
                Class analytics
              </Link>
            </div>
          </div>
        )}

        <form onSubmit={handleJoin} noValidate className="bg-slate-800 rounded-xl p-6 shadow-lg">
          <h2 className="text-xl font-semibold text-white">Join a room</h2>
          <p className="text-slate-400 text-sm mt-1">Enter the 6-character code from your host.</p>
          <div className="mt-4 flex gap-2">
            <input
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase())
                setJoinError('')
              }}
              maxLength={6}
              placeholder="ABC123"
              aria-label="Room code"
              className={`flex-1 min-w-0 rounded-md bg-slate-900 border px-3 py-2 font-mono tracking-widest text-white uppercase outline-none focus:ring-2 ${
                joinError
                  ? 'border-red-500 focus:ring-red-500/40'
                  : 'border-slate-600 focus:ring-indigo-500/40 focus:border-indigo-500'
              }`}
            />
            <button
              type="submit"
              disabled={joining}
              className="rounded-md bg-green-600 hover:bg-green-500 disabled:opacity-60 px-4 py-2 font-medium text-white"
            >
              {joining ? 'Joining...' : 'Join'}
            </button>
          </div>
          {joinError && <p className="mt-2 text-sm text-red-400">{joinError}</p>}
        </form>
      </div>

      {battles?.recent.length > 0 && (
        <div className="bg-slate-800 rounded-xl p-6 shadow-lg">
          <h2 className="text-xl font-semibold text-white mb-4">Recent battles</h2>
          <ul className="divide-y divide-slate-700">
            {battles.recent.map((b) => (
              <li key={b.code}>
                <Link
                  to={`/rooms/${b.code}/results`}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-slate-700/30 -mx-2 px-2 rounded"
                >
                  <span>
                    <span className="text-white">{b.problemTitle}</span>
                    <span className="text-sm text-slate-400">
                      {' '}
                      · rank #{b.rank} of {b.players} · {b.passed}/{b.total} tests
                    </span>
                  </span>
                  <span className="text-sm">
                    <span className="text-slate-400">{new Date(b.endedAt).toLocaleDateString()}</span>{' '}
                    <span className={`font-semibold ${ratingChangeColor(b.ratingChange)}`}>
                      {formatRatingChange(b.ratingChange)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
