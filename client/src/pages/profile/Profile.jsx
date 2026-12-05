import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import api, { parseApiError } from '../../api/client.js'
import Avatar from '../../components/common/Avatar.jsx'
import StatsCards from '../../components/profile/StatsCards.jsx'
import RatingChart from '../../components/profile/RatingChart.jsx'
import BattleHistory from '../../components/profile/BattleHistory.jsx'
import Badges from '../../components/profile/Badges.jsx'
import PracticeProgress from '../../components/profile/PracticeProgress.jsx'
import EditProfileModal from '../../components/profile/EditProfileModal.jsx'
import { CalendarDays, Pencil } from 'lucide-react'
import Alert from '../../components/hud/Alert.jsx'
import AnimatedNumber from '../../components/hud/AnimatedNumber.jsx'
import { RoleBadge } from '../../components/hud/Badges.jsx'
import GlassPanel from '../../components/hud/GlassPanel.jsx'
import GlowButton from '../../components/hud/GlowButton.jsx'
import { PageSkeleton } from '../../components/hud/Skeleton.jsx'

const ROLE_LABELS = { admin: 'Admin', host: 'Host', player: 'Player' }

// /profile/:userId: anyone's profile. Only your own can be edited, and only your own shows your email.
export default function Profile() {
  const { userId } = useParams()
  const { user: viewer, refreshUser } = useAuth()
  // The loaded profile, remembered with the id it belongs to, so opening another profile shows "Loading"
  const [result, setResult] = useState({ userId: null, data: null, error: '' })
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get(`/users/${userId}`)
      .then((res) => !cancelled && setResult({ userId, data: res.data, error: '' }))
      .catch((err) => !cancelled && setResult({ userId, data: null, error: parseApiError(err).message }))
    return () => {
      cancelled = true
    }
  }, [userId])

  const current = result.userId === userId ? result : null
  if (current?.error) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Alert tone="danger" className="text-left">
          {current.error}
        </Alert>
        <Link to="/leaderboard" className="mt-6 inline-block text-hud-cyan-soft hover:underline">
          Go to the leaderboard
        </Link>
      </div>
    )
  }
  if (!current) return <PageSkeleton label="Loading profile" />

  const { user, isMe, stats, badges, ratingHistory, practice } = current.data

  const onSaved = (updated) => {
    setResult((r) => ({ ...r, data: { ...r.data, user: updated } }))
    setEditing(false)
    refreshUser() // the navbar shows the new name / avatar too
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {/* Header */}
      <GlassPanel glow className="flex flex-wrap items-center gap-6 p-6 sm:p-8">
        {/* Avatar inside a glowing HUD ring */}
        <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
          <span aria-hidden="true" className="absolute inset-0 rounded-full border border-hud-cyan/30 border-dashed animate-hud-spin" />
          <span aria-hidden="true" className="absolute inset-2 rounded-full border-2 border-hud-cyan/60 shadow-glow" />
          <Avatar user={user} size="xl" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-2xl font-bold tracking-wide text-white sm:text-3xl">{user.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <RoleBadge role={user.role} />
            <span className="sr-only">{ROLE_LABELS[user.role] ?? user.role}</span>
            <span className="inline-flex items-center gap-1 text-slate-400">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              Member since {new Date(user.createdAt).toLocaleDateString()}
            </span>
            {isMe && user.email && <span className="text-slate-400">· {user.email} (only you see this)</span>}
          </div>
        </div>
        <div className="rounded-xl border border-hud-cyan/20 bg-hud-950/60 px-6 py-3 text-right">
          <p className="hud-label">Rating</p>
          <AnimatedNumber value={user.rating} format={(n) => Math.round(n)} className="block font-display text-4xl font-bold text-hud-cyan-soft drop-shadow-[0_0_10px_rgb(34_211_238/0.6)]" />
        </div>
        {isMe && (
          <GlowButton variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
            Edit profile
          </GlowButton>
        )}
      </GlassPanel>

      <StatsCards stats={stats} />
      <RatingChart points={ratingHistory} />
      {/* M9: your own AI reviews; admins can open anyone's */}
      <BattleHistory key={userId} userId={userId} canViewReviews={isMe || viewer.role === 'admin'} isMe={isMe} />
      <PracticeProgress practice={practice} isMe={isMe} />
      <Badges badges={badges} />

      {editing && <EditProfileModal user={user} onClose={() => setEditing(false)} onSaved={onSaved} />}
    </div>
  )
}
