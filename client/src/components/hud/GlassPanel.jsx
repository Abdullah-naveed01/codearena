/*
  HUD glass panel: semi-transparent navy with blur, a thin cyan border and corner-bracket accents.
  <GlassPanel as="section" glow brackets={false} className="p-6">...</GlassPanel>
  - as: the element to render (div by default)
  - brackets: the four cyan corner brackets (on by default)
  - glow: a soft cyan outer glow (for the most important panel on a page)
*/
export default function GlassPanel({ as: Tag = 'div', brackets = true, glow = false, className = '', children, ...props }) {
  return (
    <Tag className={`hud-glass relative rounded-xl ${glow ? 'shadow-glow' : ''} ${className}`} {...props}>
      {brackets && <CornerBrackets />}
      {children}
    </Tag>
  )
}

// Four small L-shaped brackets, one in each corner (decoration only)
export function CornerBrackets({ className = 'border-hud-cyan/60' }) {
  const base = `pointer-events-none absolute h-3 w-3 ${className}`
  return (
    <span aria-hidden="true">
      <span className={`${base} -left-px -top-px rounded-tl-xl border-l-2 border-t-2`} />
      <span className={`${base} -right-px -top-px rounded-tr-xl border-r-2 border-t-2`} />
      <span className={`${base} -bottom-px -left-px rounded-bl-xl border-b-2 border-l-2`} />
      <span className={`${base} -bottom-px -right-px rounded-br-xl border-b-2 border-r-2`} />
    </span>
  )
}
