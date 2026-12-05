import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { parseApiError } from '../../api/client.js'
import useAuth from '../../hooks/useAuth.js'
import usePagedList from '../../hooks/usePagedList.js'
import Avatar from '../common/Avatar.jsx'
import Pagination from './Pagination.jsx'

const ROLES = ['player', 'host', 'admin']
const SEARCH_DELAY_MS = 300
const inputClass =
  'rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500'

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
        <input
          type="search"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Search by name or email..."
          aria-label="Search users"
          className={`${inputClass} min-w-56 flex-1`}
        />
        <select value={role} onChange={filterChanged(setRole)} aria-label="Role" className={inputClass}>
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r} className="capitalize">
              {r[0].toUpperCase() + r.slice(1)}s
            </option>
          ))}
        </select>
        <select value={status} onChange={filterChanged(setStatus)} aria-label="Status" className={inputClass}>
          <option value="">Active and banned</option>
          <option value="active">Active</option>
          <option value="banned">Banned</option>
        </select>
      </div>

      {(error || actionError) && (
        <p className="rounded-md border border-red-500/40 bg-red-500/15 px-4 py-3 text-sm text-red-300">{actionError || error}</p>
      )}

      <div className={`overflow-x-auto rounded-xl bg-slate-800 shadow-lg ${loading ? 'opacity-70' : ''}`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Rating</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/60">
            {data?.users.map((u) => {
              const isMe = u.id === me.id
              const busy = busyId === u.id
              return (
                <tr key={u.id} className={u.banned ? 'bg-red-500/5' : ''}>
                  <td className="px-4 py-3">
                    <Link to={`/profile/${u.id}`} className="flex items-center gap-2 text-white hover:text-indigo-300">
                      <Avatar user={u} size="sm" />
                      {u.name}
                      {isMe && <span className="text-slate-400">(you)</span>}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-300">{u.email}</td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      onChange={(e) => changeRole(u, e.target.value)}
                      disabled={isMe || busy}
                      title={isMe ? 'You cannot change your own role' : 'Change role'}
                      aria-label={`Role of ${u.name}`}
                      className="rounded border border-slate-600 bg-slate-900 px-2 py-1 text-sm capitalize text-white disabled:opacity-50"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-300">{u.rating}</td>
                  <td className="px-4 py-3 text-slate-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    {u.banned ? (
                      <span
                        title={`Banned ${new Date(u.bannedAt).toLocaleString()}${u.banReason ? `: ${u.banReason}` : ''}`}
                        className="rounded bg-red-500/15 px-2 py-0.5 text-xs text-red-300"
                      >
                        Banned
                      </span>
                    ) : (
                      <span className="rounded bg-green-500/15 px-2 py-0.5 text-xs text-green-300">Active</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.banned ? (
                      <button
                        onClick={() => unban(u)}
                        disabled={busy}
                        className="rounded-md border border-green-500/50 px-3 py-1 text-green-300 hover:bg-green-500/15 disabled:opacity-40"
                      >
                        Unban
                      </button>
                    ) : (
                      <button
                        onClick={() => ban(u)}
                        disabled={busy || isMe || u.role === 'admin'}
                        title={isMe ? 'You cannot ban yourself' : u.role === 'admin' ? 'Change their role before banning' : 'Ban this user'}
                        className="rounded-md border border-red-500/50 px-3 py-1 text-red-300 hover:bg-red-500/15 disabled:opacity-40"
                      >
                        Ban
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {data && data.users.length === 0 && <p className="p-6 text-sm text-slate-400">No users match.</p>}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </div>
    </div>
  )
}
