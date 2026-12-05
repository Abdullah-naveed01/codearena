/*
  Plagiarism similarity as a bar: red with a glow at 80% or more (the flag threshold), amber below.
  <SimilarityBar value={86} />  shows "86%"; pass label to change the text (e.g. "86% similar").
*/
export default function SimilarityBar({ value, label, className = 'min-w-32 flex-1' }) {
  const high = value >= 80
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-hud-cyan/10" aria-hidden="true">
        <div
          className={`h-full rounded-full ${high ? 'bg-hud-red shadow-[0_0_8px_rgb(248_113_113)]' : 'bg-hud-amber'}`}
          style={{ width: `${Math.min(value, 100)}%` }}
        />
      </div>
      <span className={`whitespace-nowrap font-display text-sm font-semibold tabular-nums ${high ? 'text-red-300' : 'text-amber-300'}`}>
        {label ?? `${value}%`}
      </span>
    </div>
  )
}
