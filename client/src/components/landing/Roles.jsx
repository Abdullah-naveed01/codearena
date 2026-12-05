import { ChevronRight } from 'lucide-react'
import GlassPanel from '../hud/GlassPanel.jsx'
import Reveal from '../hud/Reveal.jsx'
import { ROLES } from './content.js'
import SectionHeading from './SectionHeading.jsx'

export default function Roles() {
  return (
    <section id="roles" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20">
      <SectionHeading eyebrow="Roles" title="Built for players, teachers and admins" />
      <div className="grid gap-5 md:grid-cols-3">
        {ROLES.map(({ icon: Icon, title, tagline, points }, i) => (
          <Reveal key={title} delay={i * 0.1} className="h-full">
            <GlassPanel className="h-full p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-hud-cyan/30 bg-hud-cyan/10 text-hud-cyan">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold tracking-wide text-white">{title}</h3>
                  <p className="text-xs uppercase tracking-widest text-slate-400">{tagline}</p>
                </div>
              </div>
              <ul className="mt-5 space-y-2.5">
                {points.map((point) => (
                  <li key={point} className="flex gap-2 text-sm text-slate-200">
                    <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-hud-cyan" aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
            </GlassPanel>
          </Reveal>
        ))}
      </div>
    </section>
  )
}
