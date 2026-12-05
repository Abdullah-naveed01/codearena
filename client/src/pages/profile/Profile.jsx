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
        <p className="rounded-md border border-red-500/40 bg-red-500/15 px-4 py-3 text-red-300">{current.error}</p>
        <Link to="/leaderboard" className="mt-6 inline-block text-indigo-400 hover:underline">
          Go to the leaderboard
        </Link>
      </div>
    )
  }
  if (!current) return <p className="mt-20 text-center text-slate-400">Loading profile...</p>

  const { user, isMe, stats, badges, ratingHistory, practice } = current.data

  const onSaved = (updated) => {
    setResult((r) => ({ ...r, data: { ...r.data, user: updated } }))
    setEditing(false)
    refreshUser() // the navbar shows the new name / avatar too
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-6 rounded-xl bg-slate-800 p-6 shadow-lg">
        <Avatar user={user} size="xl" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-3xl font-bold text-white">{user.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded bg-slate-700 px-2 py-0.5 text-slate-200">{ROLE_LABELS[user.role] ?? user.role}</span>
            <span className="text-slate-400">Member since {new Date(user.createdAt).toLocaleDateString()}</span>
            {isMe && user.email && <span className="text-slate-500">· {user.email} (only you see this)</span>}
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-slate-500">Rating</p>
          <p className="text-4xl font-bold text-indigo-400 tabular-nums">{user.rating}</p>
        </div>
        {isMe && (
          <button
            onClick={() => setEditing(true)}
            className="rounded-md border border-slate-600 px-4 py-2 text-sm text-slate-200 hover:bg-slate-700"
          >
            Edit profile
          </button>
        )}
      </div>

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
