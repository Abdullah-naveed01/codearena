import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'

/*
  A labelled HUD input with a cyan focus glow and an inline error message (same props as
  common/FormField: label, name, error + any <input> props). Password inputs get a show/hide toggle.
*/
export default function HudInput({ label, name, error, type = 'text', icon: Icon, ...inputProps }) {
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'
  const errorId = `${name}-error`

  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-xs font-medium uppercase tracking-widest text-slate-300">
        {label}
      </label>
      <div className="relative">
        {Icon && <Icon aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />}
        <input
          id={name}
          name={name}
          type={isPassword && visible ? 'text' : type}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`h-11 w-full rounded-lg border bg-hud-950/70 text-white placeholder:text-slate-500 outline-none transition-all duration-200
            ${Icon ? 'pl-10' : 'pl-3.5'} ${isPassword ? 'pr-11' : 'pr-3.5'}
            ${
              error
                ? 'border-hud-red/70 focus:border-hud-red focus:shadow-[0_0_0_3px_rgb(248_113_113/0.2)]'
                : 'border-hud-cyan/20 hover:border-hud-cyan/40 focus:border-hud-cyan focus:shadow-[0_0_0_3px_rgb(34_211_238/0.18),0_0_18px_rgb(34_211_238/0.25)]'
            }`}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 outline-none hover:text-hud-cyan-soft focus-visible:ring-2 focus-visible:ring-hud-cyan/70"
          >
            {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  )
}
