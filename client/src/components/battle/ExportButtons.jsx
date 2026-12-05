import { useState } from 'react'
import { downloadFile } from '../../utils/download.js'

// "Export CSV" / "Export Excel" for a battle's results (host only, M11).
// While the battle is running the file holds the current standings.
export default function ExportButtons({ roomCode, onError }) {
  const [busy, setBusy] = useState(null) // 'csv' | 'xlsx' | null

  const download = async (format) => {
    setBusy(format)
    try {
      await downloadFile(`/rooms/${roomCode}/results/export?format=${format}`, `codearena-${roomCode}-results.${format}`)
    } catch (err) {
      onError?.(err.message)
    } finally {
      setBusy(null)
    }
  }

  const buttonClass =
    'rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-700 disabled:cursor-wait disabled:opacity-60'
  return (
    <div className="flex gap-2">
      <button onClick={() => download('csv')} disabled={busy !== null} className={buttonClass}>
        {busy === 'csv' ? 'Exporting...' : 'Export CSV'}
      </button>
      <button onClick={() => download('xlsx')} disabled={busy !== null} className={buttonClass}>
        {busy === 'xlsx' ? 'Exporting...' : 'Export Excel'}
      </button>
    </div>
  )
}
