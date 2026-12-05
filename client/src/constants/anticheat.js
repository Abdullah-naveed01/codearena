// Anti-cheat (M12): labels for suspicious activity and plagiarism flags

export const ACTIVITY_TYPES = {
  tab_switch: { label: 'Switched tab', plural: 'tab switches' },
  window_blur: { label: 'Left the window', plural: 'window switches' },
  paste: { label: 'Pasted code', plural: 'pastes' },
}

// "2 tab switches · 1 paste", for tooltips
export function describeCounts(counts) {
  if (!counts?.total) return 'No suspicious activity'
  return Object.entries(ACTIVITY_TYPES)
    .filter(([type]) => counts[type] > 0)
    .map(([type, t]) => `${counts[type]} ${counts[type] === 1 ? t.label.toLowerCase() : t.plural}`)
    .join(' · ')
}

export const FLAG_STATUS = {
  open: { label: 'Open', className: 'bg-yellow-500/15 text-yellow-300' },
  confirmed: { label: 'Confirmed', className: 'bg-red-500/15 text-red-300' },
  dismissed: { label: 'Dismissed', className: 'bg-slate-600/40 text-slate-300' },
}
