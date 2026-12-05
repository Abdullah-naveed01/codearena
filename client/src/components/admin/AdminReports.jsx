import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import usePagedList from '../../hooks/usePagedList.js'
import { ACTIVITY_TYPES, FLAG_STATUS } from '../../constants/anticheat.js'
import { LANGUAGE_LABELS } from '../../constants/rooms.js'
import Pagination from './Pagination.jsx'
import PlagiarismCompareModal from './PlagiarismCompareModal.jsx'
import { Activity, ChevronDown, ChevronRight, ClipboardPaste, Copy, EyeOff, GitCompare, ShieldAlert, ShieldCheck } from 'lucide-react'
import Alert from '../hud/Alert.jsx'
import { Pill } from '../hud/Badges.jsx'
import EmptyState from '../hud/EmptyState.jsx'
import GlassPanel from '../hud/GlassPanel.jsx'
import GlowButton from '../hud/GlowButton.jsx'
import HudSelect from '../hud/HudSelect.jsx'
import SimilarityBar from '../hud/SimilarityBar.jsx'
import Skeleton, { SkeletonRows } from '../hud/Skeleton.jsx'

// Flag status colours (labels stay in constants/anticheat.js)
const FLAG_TONES = { open: 'amber', confirmed: 'red', dismissed: 'muted' }
const EVENT_ICONS = { tab_switch: Copy, window_blur: EyeOff, paste: ClipboardPaste }

function SectionTitle({ icon: Icon, title, text }) {
  return (
    <div className="min-w-0 flex-1 basis-72">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold tracking-wide text-white sm:text-xl">
        <Icon className="h-5 w-5 text-hud-red" aria-hidden="true" />
        {title}
      </h2>
      <p className="mt-1 text-xs text-slate-400">{text}</p>
    </div>
  )
}

function TableLoading({ label }) {
  return (
    <div role="status" className="p-4">
      <span className="sr-only">{label}</span>
      <SkeletonRows rows={4} />
    </div>
  )
}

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
        <SectionTitle
          icon={ShieldAlert}
          title="Plagiarism flags"
          text={
            <>
              After each battle, every pair of players&apos; submissions is compared, ignoring names, comments, whitespace and the starter code.
              Pairs at 80% or more are flagged.
            </>
          }
        />
        <HudSelect
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
          aria-label="Flag status"
          className="w-full sm:w-44"
        >
          <option value="open">Open</option>
          <option value="confirmed">Confirmed</option>
          <option value="dismissed">Dismissed</option>
          <option value="all">All</option>
        </HudSelect>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      <GlassPanel className={`overflow-hidden rounded-xl transition-opacity ${loading ? 'opacity-70' : ''}`} aria-busy={loading || undefined}>
        <div className="overflow-x-auto">
        <table className="hud-table">
          <thead>
            <tr>
              <th>Similarity</th>
              <th>Players</th>
              <th>Battle</th>
              <th>Language</th>
              <th>Flagged</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data?.flags.map((f) => (
              <tr key={f.id}>
                <td>
                  <SimilarityBar value={f.similarity} className="w-36" />
                </td>
                <td className="min-w-40 font-medium text-white">
                  <Link to={`/profile/${f.playerA.id}`} className="hover:text-hud-cyan-soft hover:underline">
                    {f.playerA.name}
                  </Link>{' '}
                  <span className="text-slate-500">&amp;</span>{' '}
                  <Link to={`/profile/${f.playerB.id}`} className="hover:text-hud-cyan-soft hover:underline">
                    {f.playerB.name}
                  </Link>
                </td>
                <td className="min-w-44">
                  <Link to={`/rooms/${f.code}/results`} className="font-mono tracking-wider text-hud-cyan-soft hover:underline">
                    {f.code}
                  </Link>{' '}
                  <span className="text-slate-400">{f.problemTitle}</span>
                </td>
                <td className="whitespace-nowrap text-slate-300">{LANGUAGE_LABELS[f.language] ?? f.language}</td>
                <td className="whitespace-nowrap text-slate-400">{new Date(f.createdAt).toLocaleString()}</td>
                <td>
                  <Pill tone={FLAG_TONES[f.status]}>{FLAG_STATUS[f.status].label}</Pill>
                </td>
                <td className="text-right">
                  <GlowButton variant="secondary" size="xs" icon={GitCompare} onClick={() => openFlag(f.id)}>
                    Compare code
                  </GlowButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {!data && !error && <TableLoading label="Loading flags..." />}
        {data && data.flags.length === 0 && (
          <EmptyState icon={ShieldCheck} text={status === 'open' ? 'No open flags. Nothing to review.' : 'No flags here.'} className="py-10" />
        )}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </GlassPanel>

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
        <SectionTitle
          icon={Activity}
          title="Suspicious activity"
          text="Tab switches, leaving the window and pastes from outside the editor during battles. Click a row for the timeline."
        />
        <HudSelect
          value={min}
          onChange={(e) => {
            setMin(e.target.value)
            setPage(1)
          }}
          aria-label="Minimum events"
          className="w-full sm:w-44"
        >
          <option value="1">Any activity</option>
          <option value="3">3+ events</option>
          <option value="5">5+ events</option>
          <option value="10">10+ events</option>
        </HudSelect>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      <GlassPanel className={`overflow-hidden rounded-xl transition-opacity ${loading ? 'opacity-70' : ''}`} aria-busy={loading || undefined}>
        <div className="overflow-x-auto">
        <table className="hud-table">
          <thead>
            <tr>
              <th>Player</th>
              <th>Battle</th>
              <th>Total</th>
              <th>Tab switches</th>
              <th>Window</th>
              <th>Pastes</th>
              <th>Last event</th>
            </tr>
          </thead>
          <tbody>
            {data?.rows.map((r) => {
              const key = `${r.code}|${r.userId}`
              const open = expanded === key
              return [
                <tr
                  key={key}
                  onClick={() => setExpanded(open ? null : key)}
                  className={`cursor-pointer ${open ? '!bg-hud-cyan/[0.07]' : ''}`}
                >
                  <td className="min-w-40 whitespace-nowrap font-medium text-white">
                    {open ? (
                      <ChevronDown className="mr-1.5 inline h-4 w-4 text-hud-cyan" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="mr-1.5 inline h-4 w-4 text-slate-500" aria-hidden="true" />
                    )}
                    <Link to={`/profile/${r.userId}`} onClick={(e) => e.stopPropagation()} className="hover:text-hud-cyan-soft hover:underline">
                      {r.name}
                    </Link>
                  </td>
                  <td className="min-w-44">
                    <Link to={`/rooms/${r.code}/results`} onClick={(e) => e.stopPropagation()} className="font-mono tracking-wider text-hud-cyan-soft hover:underline">
                      {r.code}
                    </Link>{' '}
                    <span className="text-slate-400">{r.problemTitle}</span>
                    {r.battleStatus !== 'ended' && <span className="ml-1 text-xs text-amber-300">(running)</span>}
                  </td>
                  <td>
                    <span
                      className={`inline-flex min-w-8 justify-center rounded-md border px-2 py-0.5 font-display font-semibold tabular-nums ${
                        r.counts.total >= 5 ? 'border-hud-red/50 bg-hud-red/10 text-red-300 shadow-[0_0_10px_rgb(248_113_113/0.25)]' : 'border-orange-400/40 bg-orange-400/10 text-orange-300'
                      }`}
                    >
                      {r.counts.total}
                    </span>
                  </td>
                  <td className="tabular-nums text-slate-300">{r.counts.tab_switch}</td>
                  <td className="tabular-nums text-slate-300">{r.counts.window_blur}</td>
                  <td className="whitespace-nowrap tabular-nums text-slate-300">
                    {r.counts.paste}
                    {r.pastedChars > 0 && <span className="text-slate-500"> ({r.pastedChars} chars)</span>}
                  </td>
                  <td className="whitespace-nowrap text-slate-400">{new Date(r.lastAt).toLocaleString()}</td>
                </tr>,
                open && (
                  <tr key={`${key}-timeline`}>
                    <td colSpan={7} className="!bg-hud-950/60 !px-4 !py-4 sm:!px-8">
                      <Timeline code={r.code} userId={r.userId} />
                    </td>
                  </tr>
                ),
              ]
            })}
          </tbody>
        </table>
        </div>
        {!data && !error && <TableLoading label="Loading activity..." />}
        {data && data.rows.length === 0 && <EmptyState icon={ShieldCheck} text="No suspicious activity recorded." className="py-10" />}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </GlassPanel>
    </section>
  )
}

// One player's events in one battle (GET /api/rooms/:code/anticheat?userId=)
function Timeline({ code, userId }) {
  const { data, error } = usePagedList(`/rooms/${code}/anticheat`, { userId })
  if (error) return <p className="text-sm text-red-300">{error}</p>
  if (!data)
    return (
      <div role="status" className="space-y-2">
        <span className="sr-only">Loading...</span>
        <Skeleton className="h-4 w-64 max-w-full" />
        <Skeleton className="h-4 w-56 max-w-full" />
        <Skeleton className="h-4 w-60 max-w-full" />
      </div>
    )
  return (
    <ol className="relative ml-2 space-y-1 border-l border-hud-amber/30 pl-5 text-sm">
      {[...data.timeline].reverse().map((e) => {
        const Icon = EVENT_ICONS[e.type] ?? Activity
        return (
        <li key={e.id} className="relative flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded px-2 py-1 hover:bg-hud-amber/5">
          <span aria-hidden="true" className="absolute -left-[25px] top-2.5 h-2 w-2 rounded-full bg-hud-amber shadow-[0_0_6px_rgb(251_191_36)]" />
          <span className="w-24 shrink-0 tabular-nums text-slate-400">{new Date(e.at).toLocaleTimeString()}</span>
          <span className="inline-flex items-center gap-1.5 text-slate-200">
            <Icon className="h-3.5 w-3.5 text-hud-amber" aria-hidden="true" />
            {ACTIVITY_TYPES[e.type]?.label ?? e.type}
            {e.type === 'paste' && e.chars !== null && (
              <span className="text-slate-500">
                {' '}
                ({e.chars} characters, {e.lines} {e.lines === 1 ? 'line' : 'lines'})
              </span>
            )}
          </span>
        </li>
        )
      })}
    </ol>
  )
}
