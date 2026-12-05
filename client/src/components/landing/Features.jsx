import GlassPanel from '../hud/GlassPanel.jsx'
import Reveal from '../hud/Reveal.jsx'
import { FEATURES } from './content.js'
import SectionHeading from './SectionHeading.jsx'

export default function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20">
      <SectionHeading eyebrow="Features" title="Everything a coding battle needs" intro="From the first room code to the final AI review, all in the browser." />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }, i) => (
          <Reveal key={title} delay={(i % 3) * 0.08} className="h-full">
            <GlassPanel className="group h-full p-6 transition-all duration-300 hover:-translate-y-1 hover:border-hud-cyan/40 hover:shadow-glow-sm">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-hud-cyan/30 bg-hud-cyan/10 text-hud-cyan transition-shadow group-hover:shadow-glow">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-base font-semibold tracking-wide text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{text}</p>
            </GlassPanel>
          </Reveal>
        ))}
      </div>
    </section>
  )
}
