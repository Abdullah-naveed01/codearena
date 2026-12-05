// Previous / Next under a paged admin table
export default function Pagination({ page, pages, total, onPage }) {
  if (!pages || pages <= 1) return <p className="px-4 py-3 text-xs text-slate-500">{total} in total</p>
  const button = 'rounded-md border border-slate-600 px-3 py-1 text-sm text-slate-300 hover:bg-slate-700 disabled:opacity-40'
  return (
    <div className="flex items-center justify-between px-4 py-3 text-sm text-slate-400">
      <span>{total} in total</span>
      <div className="flex items-center gap-3">
        <button className={button} disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <span>
          Page {page} of {pages}
        </span>
        <button className={button} disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  )
}
