import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import usePagedList from '../../hooks/usePagedList.js'
import { ACTIVITY_TYPES, FLAG_STATUS } from '../../constants/anticheat.js'
import { LANGUAGE_LABELS } from '../../constants/rooms.js'
import Pagination from './Pagination.jsx'
import PlagiarismCompareModal from './PlagiarismCompareModal.jsx'

const inputClass =
  'rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500'

// Reports tab: plagiarism flags to review, and suspicious activity per player per battle
export default function AdminReports() {
  return (
    <div className="space-y-8">
      <PlagiarismFlags />
      <SuspiciousActivity />
    </div>
  )
}

function PlagiarismFlags() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [status, setStatus] = useState('open')
  const [page, setPage] = useState(1)
  const { data, error, loading, reload } = usePagedList('/admin/flags/plagiarism', { status, page })

  // The open comparison is in the URL (?flag=), so Results can link straight to it
  const openFlagId = searchParams.get('flag')
  const openFlag = (id) => setSearchParams({ tab: 'reports', flag: id })
  const closeFlag = useCallback(() => setSearchParams({ tab: 'reports' }), [setSearchParams])

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Plagiarism flags</h2>
          <p className="text-xs text-slate-500">
            After each battle, every pair of players&apos; submissions is compared, ignoring names, comments, whitespace and the starter code.
            Pairs at 80% or more are flagged.
          </p>
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
          aria-label="Flag status"
          className={inputClass}
        >
          <option value="open">Open</option>
          <option value="confirmed">Confirmed</option>
          <option value="dismissed">Dismissed</option>
          <option value="all">All</option>
        </select>
      </div>

      {error && <p className="rounded-md border border-red-500/40 bg-red-500/15 px-4 py-3 text-sm text-red-300">{error}</p>}

      <div className={`overflow-x-auto rounded-xl bg-slate-800 shadow-lg ${loading ? 'opacity-70' : ''}`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">Similarity</th>
              <th className="px-4 py-3">Players</th>
              <th className="px-4 py-3">Battle</th>
              <th className="px-4 py-3">Language</th>
              <th className="px-4 py-3">Flagged</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/60">
            {data?.flags.map((f) => (
              <tr key={f.id}>
                <td className="px-4 py-3 font-semibold tabular-nums text-red-300">{f.similarity}%</td>
                <td className="px-4 py-3 text-white">
                  <Link to={`/profile/${f.playerA.id}`} className="hover:text-indigo-300 hover:underline">
                    {f.playerA.name}
                  </Link>{' '}
                  &amp;{' '}
                  <Link to={`/profile/${f.playerB.id}`} className="hover:text-indigo-300 hover:underline">
                    {f.playerB.name}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <Link to={`/rooms/${f.code}/results`} className="text-indigo-400 hover:underline">
                    {f.code}
                  </Link>{' '}
                  <span className="text-slate-400">{f.problemTitle}</span>
                </td>
                <td className="px-4 py-3 text-slate-300">{LANGUAGE_LABELS[f.language] ?? f.language}</td>
                <td className="px-4 py-3 text-slate-400">{new Date(f.createdAt).toLocaleString()}</td>
                <td className="px-4 py-3">
                  <span className={`rounded px-2 py-0.5 text-xs ${FLAG_STATUS[f.status].className}`}>{FLAG_STATUS[f.status].label}</span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => openFlag(f.id)}
                    className="rounded-md border border-indigo-500/50 px-3 py-1 text-indigo-300 hover:bg-indigo-500/15"
                  >
                    Compare code
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && data.flags.length === 0 && (
          <p className="p-6 text-sm text-slate-400">{status === 'open' ? 'No open flags. Nothing to review.' : 'No flags here.'}</p>
        )}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </div>

      {openFlagId && <PlagiarismCompareModal flagId={openFlagId} onClose={closeFlag} onReviewed={reload} />}
    </section>
  )
}

function SuspiciousActivity() {
  const [min, setMin] = useState('1')
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState(null) // `${code}|${userId}`
  const { data, error, loading } = usePagedList('/admin/flags/activity', { min, page })

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Suspicious activity</h2>
          <p className="text-xs text-slate-500">Tab switches, leaving the window and pastes from outside the editor during battles. Click a row for the timeline.</p>
        </div>
        <select
          value={min}
          onChange={(e) => {
            setMin(e.target.value)
            setPage(1)
          }}
          aria-label="Minimum events"
          className={inputClass}
        >
          <option value="1">Any activity</option>
          <option value="3">3+ events</option>
          <option value="5">5+ events</option>
          <option value="10">10+ events</option>
        </select>
      </div>

      {error && <p className="rounded-md border border-red-500/40 bg-red-500/15 px-4 py-3 text-sm text-red-300">{error}</p>}

      <div className={`overflow-x-auto rounded-xl bg-slate-800 shadow-lg ${loading ? 'opacity-70' : ''}`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">Player</th>
              <th className="px-4 py-3">Battle</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Tab switches</th>
              <th className="px-4 py-3">Window</th>
              <th className="px-4 py-3">Pastes</th>
              <th className="px-4 py-3">Last event</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/60">
            {data?.rows.map((r) => {
              const key = `${r.code}|${r.userId}`
              const open = expanded === key
              return [
                <tr
                  key={key}
                  onClick={() => setExpanded(open ? null : key)}
                  className={`cursor-pointer ${open ? 'bg-slate-700/50' : 'hover:bg-slate-700/30'}`}
                >
                  <td className="px-4 py-3 text-white">
                    <span className="mr-2 text-slate-500">{open ? '▾' : '▸'}</span>
                    <Link to={`/profile/${r.userId}`} onClick={(e) => e.stopPropagation()} className="hover:text-indigo-300 hover:underline">
                      {r.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <Link to={`/rooms/${r.code}/results`} onClick={(e) => e.stopPropagation()} className="text-indigo-400 hover:underline">
                      {r.code}
                    </Link>{' '}
                    <span className="text-slate-400">{r.problemTitle}</span>
                    {r.battleStatus !== 'ended' && <span className="ml-1 text-xs text-yellow-300">(running)</span>}
                  </td>
                  <td className={`px-4 py-3 font-semibold tabular-nums ${r.counts.total >= 5 ? 'text-red-300' : 'text-orange-300'}`}>{r.counts.total}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-300">{r.counts.tab_switch}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-300">{r.counts.window_blur}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-300">
                    {r.counts.paste}
                    {r.pastedChars > 0 && <span className="text-slate-500"> ({r.pastedChars} chars)</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-400">{new Date(r.lastAt).toLocaleString()}</td>
                </tr>,
                open && (
                  <tr key={`${key}-timeline`}>
                    <td colSpan={7} className="bg-slate-900/60 px-8 py-3">
                      <Timeline code={r.code} userId={r.userId} />
                    </td>
                  </tr>
                ),
              ]
            })}
          </tbody>
        </table>
        {data && data.rows.length === 0 && <p className="p-6 text-sm text-slate-400">No suspicious activity recorded.</p>}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </div>
    </section>
  )
}

// One player's events in one battle (GET /api/rooms/:code/anticheat?userId=)
function Timeline({ code, userId }) {
  const { data, error } = usePagedList(`/rooms/${code}/anticheat`, { userId })
  if (error) return <p className="text-sm text-red-300">{error}</p>
  if (!data) return <p className="text-sm text-slate-400">Loading...</p>
  return (
    <ol className="space-y-1 text-sm">
      {[...data.timeline].reverse().map((e) => (
        <li key={e.id} className="flex gap-4">
          <span className="w-24 shrink-0 tabular-nums text-slate-400">{new Date(e.at).toLocaleTimeString()}</span>
          <span className="text-slate-200">
            {ACTIVITY_TYPES[e.type]?.label ?? e.type}
            {e.type === 'paste' && e.chars !== null && (
              <span className="text-slate-500">
                {' '}
                ({e.chars} characters, {e.lines} {e.lines === 1 ? 'line' : 'lines'})
              </span>
            )}
          </span>
        </li>
      ))}
    </ol>
  )
}
