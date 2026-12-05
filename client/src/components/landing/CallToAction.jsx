import { ArrowRight } from 'lucide-react'
import GlassPanel from '../hud/GlassPanel.jsx'
import GlowButton from '../hud/GlowButton.jsx'
import Reveal from '../hud/Reveal.jsx'

export default function CallToAction() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <Reveal>
        <GlassPanel glow className="overflow-hidden px-6 py-12 text-center sm:px-12">
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgb(34_211_238/0.15),transparent_70%)]" />
          <h2 className="font-display text-2xl font-bold tracking-wide text-white sm:text-3xl">Ready for your first battle?</h2>
          <p className="mx-auto mt-3 max-w-lg text-slate-300">Sign up as a player to compete, or as a host to run battles for your class.</p>
          <GlowButton to="/signup" size="lg" iconRight={ArrowRight} className="mt-8">
            Create your account
          </GlowButton>
        </GlassPanel>
      </Reveal>
    </section>
  )
}
