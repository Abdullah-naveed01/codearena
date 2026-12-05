import { ChevronLeft, ChevronRight } from 'lucide-react'
import GlowButton from '../hud/GlowButton.jsx'

// Previous / Next under a paged admin table
export default function Pagination({ page, pages, total, onPage }) {
  if (!pages || pages <= 1) return <p className="px-4 py-3 text-xs text-slate-500">{total} in total</p>
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hud-cyan/10 px-4 py-3 text-sm text-slate-400">
      <span>{total} in total</span>
      <div className="flex items-center gap-2 sm:gap-3">
        <GlowButton variant="ghost" size="xs" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </GlowButton>
        <span className="whitespace-nowrap">
          Page <span className="font-display text-white">{page}</span> of {pages}
        </span>
        <GlowButton variant="ghost" size="xs" iconRight={ChevronRight} disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </GlowButton>
      </div>
    </div>
  )
}
