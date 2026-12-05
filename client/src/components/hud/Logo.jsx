import { Link } from 'react-router-dom'

// The CodeArena wordmark in Orbitron with a small glowing mark. Links to "/" unless to={null}.
export default function Logo({ to = '/', className = '' }) {
  const content = (
    <span className={`inline-flex items-center gap-2 font-display text-base font-bold tracking-wider text-white sm:text-lg ${className}`}>
      <span aria-hidden="true" className="relative flex h-6 w-6 items-center justify-center">
        <span className="absolute inset-0 rounded-full border border-hud-cyan/60" />
        <span className="h-2.5 w-2.5 rounded-full bg-hud-cyan shadow-glow" />
      </span>
      <span>
        Code<span className="text-hud-cyan">Arena</span>
      </span>
    </span>
  )
  return to ? (
    <Link to={to} aria-label="CodeArena home" className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-hud-cyan/70">
      {content}
    </Link>
  ) : (
    content
  )
}
