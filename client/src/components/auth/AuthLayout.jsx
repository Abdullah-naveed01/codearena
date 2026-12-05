import { ArrowLeft, Bot, Radio, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import GlassPanel from '../hud/GlassPanel.jsx'
import HudBackground from '../hud/HudBackground.jsx'
import HudOrb from '../hud/HudOrb.jsx'
import Logo from '../hud/Logo.jsx'

const BULLETS = [
  { icon: Radio, text: 'Live battles with a real-time leaderboard' },
  { icon: Trophy, text: 'An ELO rating that moves after every battle' },
  { icon: Bot, text: 'An AI review of your code after each battle' },
]

/*
  The HUD frame around the Login and Signup forms (layout only, no logic):
  desktop = orb + tagline + bullets on the left, the form in a glass panel on the right;
  phones = one column (logo, then the form).
*/
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="relative isolate flex min-h-screen flex-col text-slate-100">
      <HudBackground />

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-slate-300 outline-none hover:text-hud-cyan-soft focus-visible:ring-2 focus-visible:ring-hud-cyan/70"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 pb-12 lg:grid-cols-2 lg:gap-16">
        <aside className="hidden flex-col items-center text-center lg:flex">
          <HudOrb className="h-64 w-64" />
          <h2 className="hud-title-glow mt-8 font-display text-3xl font-bold tracking-[0.1em] text-white">
            CODE<span className="text-hud-cyan">ARENA</span>
          </h2>
          <p className="mt-3 max-w-sm text-slate-300">Real-time multiplayer coding battles, powered by AI.</p>
          <ul className="mt-8 space-y-3 text-left">
            {BULLETS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-slate-200">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-hud-cyan/30 bg-hud-cyan/10 text-hud-cyan">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </aside>

        <GlassPanel glow className="mx-auto w-full max-w-md p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold tracking-wide text-white">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </GlassPanel>
      </main>
    </div>
  )
}

// A red alert box above the form (server errors, the "you were banned" notice)
export function FormAlert({ children, ...props }) {
  return (
    <div className="rounded-lg border border-hud-red/40 bg-hud-red/10 px-3.5 py-2.5 text-sm text-red-200" {...props}>
      {children}
    </div>
  )
}
