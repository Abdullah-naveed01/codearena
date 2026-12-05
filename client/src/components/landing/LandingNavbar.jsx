import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import GlowButton from '../hud/GlowButton.jsx'
import Logo from '../hud/Logo.jsx'

const SECTIONS = [
  { id: 'features', label: 'Features' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'roles', label: 'Roles' },
]

// Smooth scroll to a section (instant when the user prefers reduced motion)
function scrollToSection(e, id) {
  const target = document.getElementById(id)
  if (!target) return
  e.preventDefault()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  history.replaceState(null, '', `#${id}`)
}

// Sticky glass navbar of the public landing page
export default function LandingNavbar() {
  const [open, setOpen] = useState(false)

  const link = (s, extra = '') => (
    <a
      key={s.id}
      href={`#${s.id}`}
      onClick={(e) => {
        scrollToSection(e, s.id)
        setOpen(false)
      }}
      className={`rounded-md px-3 py-2 text-sm text-slate-300 outline-none transition-colors hover:text-hud-cyan-soft focus-visible:ring-2 focus-visible:ring-hud-cyan/70 ${extra}`}
    >
      {s.label}
    </a>
  )

  return (
    <header className="sticky top-0 z-40 border-b border-hud-cyan/10 bg-hud-950/70 backdrop-blur-lg">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-4">
        <Logo />
        <div className="hidden items-center gap-1 md:flex">{SECTIONS.map((s) => link(s))}</div>
        <div className="flex items-center gap-1 sm:gap-2">
          <GlowButton to="/login" variant="ghost" size="sm" className="px-2.5 sm:px-3.5">
            Login
          </GlowButton>
          <GlowButton to="/signup" size="sm" className="px-3 sm:px-3.5">
            Sign up
          </GlowButton>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="landing-menu"
            className="flex h-9 w-9 items-center justify-center rounded-md text-slate-300 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-hud-cyan/70 md:hidden"
          >
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </nav>
      {open && (
        <div id="landing-menu" className="border-t border-hud-cyan/10 px-3 pb-3 md:hidden">
          <div className="flex flex-col">{SECTIONS.map((s) => link(s, 'py-3'))}</div>
        </div>
      )}
    </header>
  )
}
