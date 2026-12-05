import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'
import api, { parseApiError } from '../api/client.js'
import { getSocket } from '../socket/socket.js'
import { ROOM_CODE_REGEX } from '../constants/rooms.js'
import { formatRatingChange, ratingChangeColor } from '../utils/format.js'
import { ArrowRight, DoorOpen, History, LogIn, LogOut, PlusCircle, Radio, ShieldCheck, Swords } from 'lucide-react'
import AnimatedNumber from '../components/hud/AnimatedNumber.jsx'
import Alert from '../components/hud/Alert.jsx'
import { RoleBadge, VerdictBadge } from '../components/hud/Badges.jsx'
import GlassPanel from '../components/hud/GlassPanel.jsx'
import GlowButton from '../components/hud/GlowButton.jsx'
import HudOrb from '../components/hud/HudOrb.jsx'
import { SkeletonRows } from '../components/hud/Skeleton.jsx'
import StatRing from '../components/hud/StatRing.jsx'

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

  const last = battles?.recent[0]

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {allowedBack && !allowedBack.live && (
        <Alert tone="success" icon={false} className="flex-wrap items-center !py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-emerald-200">
              The host let you back into room <span className="font-mono font-semibold text-white">{allowedBack.code}</span>.
            </p>
            <GlowButton to={`/rooms/${allowedBack.code}`} variant="success" size="sm" icon={LogIn}>
              Join again
            </GlowButton>
          </div>
        </Alert>
      )}

      {notice && !allowedBack && <Alert tone="warning">{notice}</Alert>}

      {battles?.active && (
        <GlassPanel glow className="flex flex-wrap items-center justify-between gap-4 !border-hud-green/40 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full rounded-full bg-hud-green opacity-70 animate-hud-ping" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-hud-green" />
            </span>
            <div>
              <p className="font-display font-semibold tracking-wide text-emerald-300">You have a battle in progress</p>
              <p className="text-sm text-slate-300">
                Room <span className="font-mono text-white">{battles.active.code}</span>
                {battles.active.asHost ? ' (you are the host)' : ': your code and score are saved.'}
              </p>
            </div>
          </div>
          <GlowButton to={`/rooms/${battles.active.code}/${battles.active.asHost ? 'host' : 'battle'}`} variant="success" iconRight={ArrowRight}>
            Rejoin
          </GlowButton>
        </GlassPanel>
      )}

      {/* Welcome panel */}
      <GlassPanel className="overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col items-center gap-8 md:flex-row">
          <HudOrb className="h-36 w-36 sm:h-44 sm:w-44">
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-[0.25em] text-cyan-100/80">Rating</p>
              <AnimatedNumber value={user.rating} duration={1.4} format={(n) => Math.round(n)} className="font-display text-3xl font-bold text-white drop-shadow-[0_0_10px_rgb(34_211_238)]" />
            </div>
          </HudOrb>

          <div className="min-w-0 flex-1 text-center md:text-left">
            <p className="hud-label !text-hud-cyan-soft">Welcome back</p>
            <h1 className="mt-1 truncate font-display text-2xl font-bold tracking-wide text-white sm:text-3xl">Welcome, {user.name}</h1>
            <p className="mt-1 truncate text-slate-400">{user.email}</p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 md:justify-start">
              <div className="rounded-lg border border-hud-cyan/15 bg-hud-950/50 px-4 py-2.5">
                <p className="hud-label">Role</p>
                <p className="mt-1 flex items-center gap-2 text-lg font-semibold text-white">
                  {ROLE_LABELS[user.role]} <RoleBadge role={user.role} className="hidden sm:inline-flex" />
                </p>
              </div>
              <div className="rounded-lg border border-hud-cyan/15 bg-hud-950/50 px-4 py-2.5">
                <p className="hud-label">Rating</p>
                <p className="mt-1 font-display text-lg font-semibold text-hud-cyan-soft">
                  {user.rating}
                  {lastChange !== undefined && (
                    <span className={`ml-2 text-sm ${ratingChangeColor(lastChange)}`} title="Change after your last battle">
                      {formatRatingChange(lastChange)}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <GlowButton onClick={handleLogout} variant="danger" size="sm" icon={LogOut} className="mt-5">
              Logout
            </GlowButton>
          </div>

          {/* Gauges for the last battle (data the dashboard already shows) */}
          {last && (
            <div className="flex gap-6">
              <StatRing value={last.passed} max={last.total} tone={last.passed === last.total ? 'green' : 'cyan'} label="Last tests" size={96}>
                <span className="text-lg">
                  {last.passed}
                  <span className="text-xs text-slate-400">/{last.total}</span>
                </span>
              </StatRing>
              <StatRing value={last.players - last.rank + 1} max={last.players} tone={last.rank === 1 ? 'green' : 'amber'} label="Last rank" size={96}>
                <span className="text-lg">
                  #{last.rank}
                  <span className="text-xs text-slate-400">/{last.players}</span>
                </span>
              </StatRing>
            </div>
          )}
        </div>
      </GlassPanel>

      {/* Action cards */}
      <div className="grid gap-6 md:grid-cols-2">
        {user.role === 'host' && (
          <GlassPanel className="group flex flex-col p-6 transition-shadow hover:shadow-glow">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-hud-cyan/40 bg-hud-cyan/10 text-hud-cyan shadow-glow-sm">
                <PlusCircle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-display text-xl font-semibold tracking-wide text-white">Host a battle</h2>
            </div>
            <p className="mt-3 flex-1 text-sm text-slate-300">Create a room, pick the settings and share the code with your players.</p>
            <GlowButton to="/rooms/new" size="lg" icon={Swords} className="mt-5 w-full">
              Create Room
            </GlowButton>
            <div className="mt-4 flex gap-5 text-sm">
              <Link to="/my-rooms" className="inline-flex items-center gap-1.5 text-hud-cyan-soft hover:underline">
                <DoorOpen className="h-4 w-4" aria-hidden="true" />
                My Rooms
              </Link>
              <Link to="/analytics" className="inline-flex items-center gap-1.5 text-hud-cyan-soft hover:underline">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Class analytics
              </Link>
            </div>
          </GlassPanel>
        )}

        <GlassPanel as="form" onSubmit={handleJoin} noValidate className="flex flex-col p-6 transition-shadow hover:shadow-glow">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-hud-green/40 bg-hud-green/10 text-hud-green shadow-[0_0_12px_rgb(52_211_153/0.25)]">
              <Radio className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-semibold tracking-wide text-white">Join a room</h2>
          </div>
          <p className="mt-3 text-sm text-slate-300">Enter the 6-character code from your host.</p>
          <div className="mt-5 flex gap-2">
            <input
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase())
                setJoinError('')
              }}
              maxLength={6}
              placeholder="ABC123"
              aria-label="Room code"
              aria-invalid={joinError ? 'true' : undefined}
              className="hud-field h-12 min-w-0 flex-1 px-4 text-center font-display text-lg uppercase tracking-[0.4em] placeholder:text-slate-500"
            />
            <GlowButton type="submit" variant="success" size="lg" loading={joining} loadingText="Joining...">
              Join
            </GlowButton>
          </div>
          {joinError && <p className="mt-2 text-sm text-red-300">{joinError}</p>}
        </GlassPanel>
      </div>

      {/* Recent battles as a timeline */}
      {battles === null ? (
        <GlassPanel className="p-6">
          <SkeletonRows rows={3} />
        </GlassPanel>
      ) : (
        battles.recent.length > 0 && (
          <GlassPanel className="p-6">
            <h2 className="mb-5 flex items-center gap-2 font-display text-lg font-semibold tracking-wide text-white">
              <History className="h-5 w-5 text-hud-cyan" aria-hidden="true" />
              Recent battles
            </h2>
            <ol className="relative space-y-1 border-l border-hud-cyan/20 pl-6">
              {battles.recent.map((b) => (
                <li key={b.code} className="relative">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[29px] top-4 h-2.5 w-2.5 rounded-full ring-4 ring-hud-950 ${
                      b.ratingChange > 0 ? 'bg-hud-green shadow-[0_0_8px_rgb(52_211_153)]' : b.ratingChange < 0 ? 'bg-hud-red shadow-[0_0_8px_rgb(248_113_113)]' : 'bg-hud-cyan shadow-glow-sm'
                    }`}
                  />
                  <Link
                    to={`/rooms/${b.code}/results`}
                    className="-mx-2 flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-3 transition-colors hover:bg-hud-cyan/5"
                  >
                    <span className="min-w-0">
                      <span className="font-medium text-white">{b.problemTitle}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-400">
                        <VerdictBadge verdict={b.bestVerdict} />
                        <span>
                          rank #{b.rank} of {b.players} · {b.passed}/{b.total} tests
                        </span>
                      </span>
                    </span>
                    <span className="flex items-center gap-3 text-sm">
                      <span className="text-slate-400">{new Date(b.endedAt).toLocaleDateString()}</span>
                      <span className={`min-w-10 text-right font-display font-semibold ${ratingChangeColor(b.ratingChange)}`}>
                        {formatRatingChange(b.ratingChange)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </GlassPanel>
        )
      )}
    </div>
  )
}
