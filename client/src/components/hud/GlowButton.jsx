import { Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'

/*
  HUD button. Renders a router <Link> when `to` is given, an <a> when `href` is given,
  otherwise a <button> (type="button" unless you pass type="submit").
  variant: 'primary' (glowing cyan), 'secondary' (cyan outline), 'ghost' (text only),
           'danger' (red: destructive actions), 'success' (green)
  size: 'xs' | 'sm' | 'md' | 'lg'
  loading: shows a spinner and disables the button (loadingText replaces the label)
  icon / iconRight: lucide icon components shown before / after the label
*/
const VARIANTS = {
  primary:
    'bg-hud-cyan text-hud-950 font-semibold shadow-glow-sm hover:shadow-glow-lg hover:bg-hud-cyan-soft focus-visible:shadow-glow-lg',
  secondary:
    'border border-hud-cyan/50 bg-hud-cyan/5 text-hud-cyan-soft hover:bg-hud-cyan/15 hover:border-hud-cyan hover:shadow-glow-sm',
  ghost: 'text-slate-200 hover:text-white hover:bg-white/5',
  danger: 'border border-hud-red/50 bg-hud-red/15 text-red-200 hover:bg-hud-red/25 hover:border-hud-red hover:shadow-[0_0_18px_rgb(248_113_113/0.35)]',
  success: 'bg-emerald-400 text-hud-950 font-semibold shadow-[0_0_12px_rgb(52_211_153/0.3)] hover:bg-emerald-300 hover:shadow-[0_0_24px_rgb(52_211_153/0.45)]',
}
const SIZES = {
  xs: 'h-7 px-2.5 text-xs gap-1',
  sm: 'h-9 px-3.5 text-sm gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2',
}

export default function GlowButton({
  variant = 'primary',
  size = 'md',
  to,
  href,
  loading = false,
  loadingText,
  icon: Icon,
  iconRight: IconRight,
  className = '',
  children,
  type = 'button',
  disabled,
  ...props
}) {
  const classes = `inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium tracking-wide outline-none transition-all duration-200
    focus-visible:ring-2 focus-visible:ring-hud-cyan/70 focus-visible:ring-offset-2 focus-visible:ring-offset-hud-950
    disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${SIZES[size]} ${className}`

  const content = (
    <>
      {loading ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : Icon && <Icon aria-hidden="true" className="h-4 w-4" />}
      <span>{loading && loadingText ? loadingText : children}</span>
      {!loading && IconRight && <IconRight aria-hidden="true" className="h-4 w-4" />}
    </>
  )

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {content}
      </Link>
    )
  }
  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {content}
      </a>
    )
  }
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={classes} {...props}>
      {content}
    </button>
  )
}
