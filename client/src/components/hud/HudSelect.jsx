import { ChevronDown } from 'lucide-react'

/*
  A native <select> in HUD style (keeps native keyboard and mobile behaviour).
  All props go to the <select>; pass <option>s as children. className styles the wrapper.
*/
export default function HudSelect({ className = '', selectClassName = 'h-10', children, ...props }) {
  return (
    <div className={`relative ${className}`}>
      <select {...props} className={`hud-field w-full appearance-none pl-3 pr-9 text-sm ${selectClassName}`}>
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-hud-cyan/70" />
    </div>
  )
}
