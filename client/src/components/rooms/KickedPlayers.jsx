import { useEffect, useRef, useState } from 'react'
import api, { parseApiError } from '../../api/client.js'
import { UserCheck, UserX } from 'lucide-react'
import { Pill } from '../hud/Badges.jsx'
import GlassPanel from '../hud/GlassPanel.jsx'
import GlowButton from '../hud/GlowButton.jsx'

/*
  The players the host removed from a room, each with an "Allow back" button (host only, M11).
  In the lobby an allowed player can join again with the code; during a battle they go straight
  back in, keeping the attempts they had already used.
  refreshKey: change it (e.g. after a kick) to load the list again.
*/
export default function KickedPlayers({ roomCode, live, refreshKey, onError }) {
  const [players, setPlayers] = useState([])
  const [busyId, setBusyId] = useState(null)
  const [reload, setReload] = useState(0)
  // Kept in a ref, so a new onError function on every render does not reload the list
  const onErrorRef = useRef(onError)
  useEffect(() => {
    onErrorRef.current = onError
  })

  useEffect(() => {
    let cancelled = false
    api
      .get(`/rooms/${roomCode}/kicked`)
      .then((res) => !cancelled && setPlayers(res.data.players))
      .catch((err) => !cancelled && onErrorRef.current?.(parseApiError(err).message))
    return () => {
      cancelled = true
    }
  }, [roomCode, refreshKey, reload])

  if (players.length === 0) return null

  const allowBack = async (player) => {
    const question = live
      ? `Let ${player.name} back into the battle? They keep the attempts they already used.`
      : `Let ${player.name} join this room again?`
    if (!window.confirm(question)) return
    setBusyId(player.id)
    try {
      await api.post(`/rooms/${roomCode}/unkick`, { userId: player.id })
      setReload((n) => n + 1)
    } catch (err) {
      onError?.(parseApiError(err).message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <GlassPanel className="p-6">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold tracking-wide text-white">
        <UserX className="h-4 w-4 text-hud-red" aria-hidden="true" />
        Removed players <span className="font-sans text-sm font-normal text-slate-400">({players.length})</span>
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        {live ? 'Players you allow back return to this battle.' : 'Players you allow back can join again with the room code.'}
      </p>
      <ul className="mt-3 divide-y divide-hud-cyan/10">
        {players.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 py-3">
            <span className="flex min-w-0 items-center gap-3">
              <span className="truncate text-slate-200">{p.name}</span>
              <Pill tone="cyan" className="font-display">
                {p.rating}
              </Pill>
            </span>
            <GlowButton variant="secondary" size="xs" icon={UserCheck} onClick={() => allowBack(p)} disabled={busyId === p.id} className="!border-hud-green/50 !text-emerald-300 hover:!bg-hud-green/15">
              {busyId === p.id ? 'Allowing...' : 'Allow back'}
            </GlowButton>
          </li>
        ))}
      </ul>
    </GlassPanel>
  )
}
