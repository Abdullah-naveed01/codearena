import Reveal from '../hud/Reveal.jsx'
import { STEPS } from './content.js'
import SectionHeading from './SectionHeading.jsx'

// 4 steps joined by a glowing line: horizontal on wide screens, vertical on phones
export default function HowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20">
      <SectionHeading eyebrow="How it works" title="From room code to results" />
      <ol className="relative grid gap-10 lg:grid-cols-4 lg:gap-6">
        {/* The connecting line */}
        <span
          aria-hidden="true"
          className="absolute bottom-6 left-6 top-6 w-px bg-linear-to-b from-hud-cyan/0 via-hud-cyan/70 to-hud-cyan/0 shadow-glow lg:bottom-auto lg:left-[12.5%] lg:right-[12.5%] lg:top-6 lg:h-px lg:w-auto lg:bg-linear-to-r"
        />
        {STEPS.map((step, i) => (
          <Reveal as="li" key={step.title} delay={i * 0.12} className="relative flex gap-5 lg:flex-col lg:items-center lg:text-center">
            <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-hud-cyan/60 bg-hud-950 font-display text-lg font-bold text-hud-cyan shadow-glow">
              {i + 1}
            </span>
            <div>
              <h3 className="font-display text-base font-semibold tracking-wide text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{step.text}</p>
            </div>
          </Reveal>
        ))}
      </ol>
    </section>
  )
}
