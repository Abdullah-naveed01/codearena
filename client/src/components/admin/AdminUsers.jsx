import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { parseApiError } from '../../api/client.js'
import useAuth from '../../hooks/useAuth.js'
import usePagedList from '../../hooks/usePagedList.js'
import Avatar from '../common/Avatar.jsx'
import Pagination from './Pagination.jsx'
import { Ban, Search, ShieldCheck, Users } from 'lucide-react'
import Alert from '../hud/Alert.jsx'
import { Pill, RoleBadge } from '../hud/Badges.jsx'
import EmptyState from '../hud/EmptyState.jsx'
import GlassPanel from '../hud/GlassPanel.jsx'
import GlowButton from '../hud/GlowButton.jsx'
import HudSelect from '../hud/HudSelect.jsx'
import { SkeletonRows } from '../hud/Skeleton.jsx'

const ROLES = ['player', 'host', 'admin']
const SEARCH_DELAY_MS = 300

// Users tab: search, change role, ban / unban
export default function AdminUsers() {
  const { user: me } = useAuth()
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('') // what was typed, once typing stops
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const { data, error, loading, reload } = usePagedList('/admin/users', { search, role, status, page })

  // Search a moment after typing stops, from page 1
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed)
      setPage(1)
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [typed])

  const act = async (userId, request) => {
    setBusyId(userId)
    setActionError('')
    try {
      await request()
      await reload()
    } catch (err) {
      setActionError(parseApiError(err).message)
    } finally {
      setBusyId(null)
    }
  }

  const changeRole = (u, newRole) => {
    if (!window.confirm(`Make ${u.name} a ${newRole}?`)) return
    act(u.id, () => api.patch(`/admin/users/${u.id}/role`, { role: newRole }))
  }

  const ban = (u) => {
    const reason = window.prompt(`Ban ${u.name}? They are logged out at once and cannot log in.\n\nReason (optional, shown to them):`, '')
    if (reason === null) return // cancelled
    act(u.id, () => api.post(`/admin/users/${u.id}/ban`, { reason }))
  }

  const unban = (u) => act(u.id, () => api.post(`/admin/users/${u.id}/unban`))

  const filterChanged = (setter) => (e) => {
    setter(e.target.value)
    setPage(1)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-hud-cyan/70" />
          <input
            type="search"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Search by name or email..."
            aria-label="Search users"
            className="hud-field h-10 w-full pl-9 pr-3 text-sm placeholder:text-slate-500"
          />
        </div>
        <HudSelect value={role} onChange={filterChanged(setRole)} aria-label="Role" className="w-full sm:w-auto">
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r} className="capitalize">
              {r[0].toUpperCase() + r.slice(1)}s
            </option>
          ))}
        </HudSelect>
        <HudSelect value={status} onChange={filterChanged(setStatus)} aria-label="Status" className="w-full sm:w-auto">
          <option value="">Active and banned</option>
          <option value="active">Active</option>
          <option value="banned">Banned</option>
        </HudSelect>
      </div>

      {(error || actionError) && (
        <Alert tone="danger">{actionError || error}</Alert>
      )}

      <GlassPanel className={`overflow-hidden rounded-xl transition-opacity ${loading ? 'opacity-70' : ''}`} aria-busy={loading || undefined}>
        <div className="overflow-x-auto">
        <table className="hud-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Role</th>
              <th>Rating</th>
              <th>Joined</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data?.users.map((u) => {
              const isMe = u.id === me.id
              const busy = busyId === u.id
              return (
                <tr key={u.id} className={u.banned ? 'bg-hud-red/5 shadow-[inset_2px_0_0_rgb(248_113_113/0.6)]' : ''}>
                  <td className="min-w-44">
                    <Link to={`/profile/${u.id}`} className="flex items-center gap-2 font-medium text-white hover:text-hud-cyan-soft">
                      <Avatar user={u} size="sm" />
                      {u.name}
                      {isMe && <span className="text-slate-400">(you)</span>}
                    </Link>
                  </td>
                  <td className="text-slate-300">{u.email}</td>
                  <td>
                    <div className="flex items-center gap-2">
                    <RoleBadge role={u.role} />
                    <select
                      value={u.role}
                      onChange={(e) => changeRole(u, e.target.value)}
                      disabled={isMe || busy}
                      title={isMe ? 'You cannot change your own role' : 'Change role'}
                      aria-label={`Role of ${u.name}`}
                      className="hud-field h-8 px-2 text-xs capitalize"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    </div>
                  </td>
                  <td className="font-display tabular-nums text-slate-200">{u.rating}</td>
                  <td className="whitespace-nowrap text-slate-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td>
                    {u.banned ? (
                      <Pill
                        tone="red"
                        title={`Banned ${new Date(u.bannedAt).toLocaleString()}${u.banReason ? `: ${u.banReason}` : ''}`}
                      >
                        Banned
                      </Pill>
                    ) : (
                      <Pill tone="green">Active</Pill>
                    )}
                  </td>
                  <td className="text-right">
                    {u.banned ? (
                      <GlowButton variant="success" size="xs" icon={ShieldCheck} onClick={() => unban(u)} disabled={busy}>
                        Unban
                      </GlowButton>
                    ) : (
                      <GlowButton
                        variant="danger"
                        size="xs"
                        icon={Ban}
                        onClick={() => ban(u)}
                        disabled={busy || isMe || u.role === 'admin'}
                        title={isMe ? 'You cannot ban yourself' : u.role === 'admin' ? 'Change their role before banning' : 'Ban this user'}
                      >
                        Ban
                      </GlowButton>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
        {!data && !error && (
          <div role="status" className="p-4">
            <span className="sr-only">Loading users...</span>
            <SkeletonRows rows={6} />
          </div>
        )}
        {data && data.users.length === 0 && <EmptyState icon={Users} text="No users match." className="py-10" />}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </GlassPanel>
    </div>
  )
}
