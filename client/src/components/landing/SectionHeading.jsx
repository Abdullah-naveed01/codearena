import Reveal from '../hud/Reveal.jsx'

// A section title: small cyan label above an Orbitron heading, optional intro line
export default function SectionHeading({ eyebrow, title, intro }) {
  return (
    <Reveal className="mx-auto mb-12 max-w-2xl text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-hud-cyan-soft">{eyebrow}</p>
      <h2 className="mt-3 font-display text-2xl font-bold tracking-wide text-white sm:text-4xl">{title}</h2>
      {intro && <p className="mt-4 text-slate-300">{intro}</p>}
    </Reveal>
  )
}
