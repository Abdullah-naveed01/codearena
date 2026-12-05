import { useEffect, useRef, useState } from 'react'
import api, { parseApiError } from '../../api/client.js'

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
    <div className="rounded-xl bg-slate-800 p-6 shadow-lg">
      <h2 className="text-lg font-semibold text-white">
        Removed players <span className="font-normal text-slate-400">({players.length})</span>
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        {live ? 'Players you allow back return to this battle.' : 'Players you allow back can join again with the room code.'}
      </p>
      <ul className="mt-3 divide-y divide-slate-700">
        {players.map((p) => (
          <li key={p.id} className="flex items-center justify-between py-3">
            <span className="flex items-center gap-3">
              <span className="text-slate-300">{p.name}</span>
              <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-xs text-indigo-300">{p.rating}</span>
            </span>
            <button
              onClick={() => allowBack(p)}
              disabled={busyId === p.id}
              className="rounded-md border border-green-500/50 px-3 py-1 text-sm text-green-300 hover:bg-green-500/15 disabled:opacity-50"
            >
              {busyId === p.id ? 'Allowing...' : 'Allow back'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
