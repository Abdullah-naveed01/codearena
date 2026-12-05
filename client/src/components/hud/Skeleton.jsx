/*
  Skeleton loaders (shimmer placeholders) used instead of "Loading..." text.
  <Skeleton className="h-4 w-32" />  one block
  <PageSkeleton label="Loading profile" />  a generic page placeholder (screen readers hear the label)
*/
export default function Skeleton({ className = 'h-4 w-full' }) {
  return <div aria-hidden="true" className={`hud-skeleton ${className}`} />
}

export function SkeletonRows({ rows = 5, className = '' }) {
  return (
    <div aria-hidden="true" className={`space-y-3 ${className}`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  )
}

export function PageSkeleton({ label = 'Loading', className = 'mx-auto max-w-5xl px-4 py-10' }) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">{label}...</span>
      <Skeleton className="h-8 w-64" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="mt-6 h-64" />
    </div>
  )
}

// Placeholder while the Monaco editor loads: faint code lines
export function EditorSkeleton({ label = 'Loading editor' }) {
  const widths = ['w-2/5', 'w-3/5', 'w-1/2', 'w-4/5', 'w-1/3', 'w-2/3', 'w-1/4']
  return (
    <div role="status" className="h-full w-full space-y-3 bg-hud-950 p-4">
      <span className="sr-only">{label}...</span>
      {widths.map((w, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-3 w-5" />
          <Skeleton className={`h-3 ${w}`} />
        </div>
      ))}
    </div>
  )
}
