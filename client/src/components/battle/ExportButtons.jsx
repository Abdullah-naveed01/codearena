import { FileSpreadsheet, FileText } from 'lucide-react'
import { useState } from 'react'
import { downloadFile } from '../../utils/download.js'
import GlowButton from '../hud/GlowButton.jsx'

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

  return (
    <div className="flex gap-2">
      <GlowButton variant="secondary" size="sm" icon={FileText} onClick={() => download('csv')} disabled={busy !== null} className="disabled:cursor-wait">
        {busy === 'csv' ? 'Exporting...' : 'Export CSV'}
      </GlowButton>
      <GlowButton variant="secondary" size="sm" icon={FileSpreadsheet} onClick={() => download('xlsx')} disabled={busy !== null} className="disabled:cursor-wait">
        {busy === 'xlsx' ? 'Exporting...' : 'Export Excel'}
      </GlowButton>
    </div>
  )
}
