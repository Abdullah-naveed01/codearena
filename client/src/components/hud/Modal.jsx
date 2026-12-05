import { X } from 'lucide-react'
import { CornerBrackets } from './GlassPanel.jsx'

/*
  Glass modal frame (markup only: it adds NO behaviour of its own).
  - onBackdropClick: called when the dark backdrop is clicked. Pass it only for dialogs that already
    close that way; leave it out to keep a dialog open on backdrop clicks.
  - onClose: shows the × button (same handler the dialog already uses).
  - header: content of the header row (title, subtitle...); children: the scrolling body;
    footer: an optional fixed footer row.
  Escape-key handling stays in each dialog, exactly as before.
*/
const WIDTHS = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl', full: 'max-w-6xl' }

export default function Modal({ onBackdropClick, onClose, header, footer, size = 'lg', label, labelledBy, className = '', bodyClassName = 'px-6 py-5', children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-hud-950/80 p-3 backdrop-blur-sm sm:p-4" onClick={onBackdropClick}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        aria-labelledby={labelledBy}
        onClick={(e) => e.stopPropagation()}
        className={`hud-glass relative flex max-h-[92vh] w-full flex-col rounded-xl shadow-glow ${WIDTHS[size] ?? size} ${className}`}
      >
        <CornerBrackets />
        {(header || onClose) && (
          <div className="flex items-start justify-between gap-4 border-b border-hud-cyan/15 px-6 py-4">
            <div className="min-w-0 flex-1">{header}</div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="-mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        <div className={`min-h-0 flex-1 overflow-y-auto ${bodyClassName}`}>{children}</div>
        {footer && <div className="border-t border-hud-cyan/15 px-6 py-4">{footer}</div>}
      </div>
    </div>
  )
}

// The small cyan label + title used in modal headers
export function ModalTitle({ eyebrow, title, subtitle, id }) {
  return (
    <>
      {eyebrow && <p className="hud-label !text-hud-cyan-soft">{eyebrow}</p>}
      <h2 id={id} className="font-display text-lg font-semibold tracking-wide text-white">
        {title}
      </h2>
      {subtitle && <div className="mt-0.5 text-sm text-slate-400">{subtitle}</div>}
    </>
  )
}
