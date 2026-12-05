import { motion } from 'framer-motion'
import { ArrowRight, Code2 } from 'lucide-react'
import AnimatedNumber from '../hud/AnimatedNumber.jsx'
import GlowButton from '../hud/GlowButton.jsx'
import HudOrb from '../hud/HudOrb.jsx'
import StatusBadge from '../hud/StatusBadge.jsx'
import { HERO_FACTS } from './content.js'

// Where each stat chip sits around the orb on wide screens (on phones they wrap below it)
const CHIP_POSITIONS = ['lg:left-0 lg:top-[14%]', 'lg:right-0 lg:top-[14%]', 'lg:left-[2%] lg:bottom-[12%]', 'lg:right-[2%] lg:bottom-[12%]']

const SERVER_STATUS = {
  checking: { tone: 'amber', label: 'Checking server...' },
  connected: { tone: 'green', label: 'Server online' },
  error: { tone: 'red', label: 'Server not reachable' },
}

function FactChip({ fact, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, delay: 0.5 + index * 0.12 }}
      className={`hud-glass rounded-lg px-4 py-2.5 text-left lg:absolute ${CHIP_POSITIONS[index]}`}
    >
      <p className="font-display text-xl font-semibold text-hud-cyan">
        {fact.text ?? <AnimatedNumber value={fact.value} duration={fact.value > 100 ? 1.6 : 0.8} />}
        <span className="ml-2 align-middle font-sans text-xs font-medium uppercase tracking-widest text-slate-200">{fact.label}</span>
      </p>
      <p className="text-xs text-slate-400">{fact.detail}</p>
    </motion.div>
  )
}

// serverStatus: 'checking' | 'connected' | 'error' (the /api/health check, as on the old home page)
export default function Hero({ serverStatus }) {
  const status = SERVER_STATUS[serverStatus] ?? SERVER_STATUS.checking
  return (
    <section className="relative mx-auto flex max-w-6xl flex-col items-center px-4 pb-20 pt-10 text-center sm:pt-14">
      <StatusBadge tone={status.tone} pulse={serverStatus !== 'error'}>
        {status.label}
      </StatusBadge>

      <div className="relative mt-6 flex w-full flex-col items-center lg:h-[460px] lg:justify-center">
        <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease: 'easeOut' }}>
          <HudOrb className="h-56 w-56 sm:h-72 sm:w-72 lg:h-[380px] lg:w-[380px]">
            <Code2 className="h-10 w-10 text-white/90 drop-shadow-[0_0_10px_rgb(34_211_238)] sm:h-12 sm:w-12" aria-hidden="true" />
          </HudOrb>
        </motion.div>
        <div className="mt-6 grid w-full max-w-md grid-cols-2 gap-3 lg:contents">
          {HERO_FACTS.map((fact, i) => (
            <FactChip key={fact.label} fact={fact} index={i} />
          ))}
        </div>
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2 }} className="mt-8">
        <h1 className="hud-title-glow font-display text-4xl font-extrabold tracking-[0.12em] text-white sm:text-6xl">
          CODE<span className="text-hud-cyan">ARENA</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base text-slate-300 sm:text-lg">Real-time multiplayer coding battles, powered by AI</p>
        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <GlowButton to="/signup" size="lg" iconRight={ArrowRight}>
            Start battling
          </GlowButton>
          <GlowButton to="/login" size="lg" variant="secondary">
            Try practice
          </GlowButton>
        </div>
      </motion.div>
    </section>
  )
}
