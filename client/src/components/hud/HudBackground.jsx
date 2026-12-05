/*
  The page backdrop for HUD pages: deep navy gradient, a faint grid, soft radial glows and a few
  slowly drifting particles. Fixed behind the content (put it first inside a `relative` page).
  Light on the CPU: ~24 particles, CSS transform/opacity animations only, nothing in JavaScript.
  Particles stop moving when the user prefers reduced motion (index.css).
*/

// Fixed pseudo-random particles (same on every render, so rendering stays pure)
function makeParticles(count) {
  let seed = 7
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  return Array.from({ length: count }, () => ({
    left: `${rand() * 100}%`,
    top: `${40 + rand() * 65}%`,
    size: 1 + rand() * 2.5,
    duration: `${18 + rand() * 22}s`,
    delay: `${-rand() * 30}s`, // negative: already mid-way when the page opens
    driftX: `${(rand() - 0.5) * 80}px`,
    peak: 0.25 + rand() * 0.5,
  }))
}
const PARTICLES = makeParticles(24)

export default function HudBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-linear-to-b from-hud-950 via-hud-950 to-hud-900">
      <div className="hud-grid absolute inset-0" />
      <div className="absolute left-1/2 top-[-20%] h-[70vh] w-[90vw] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgb(34_211_238/0.14),transparent_65%)]" />
      <div className="absolute bottom-[-25%] right-[-10%] h-[60vh] w-[60vw] rounded-full bg-[radial-gradient(ellipse_at_center,rgb(59_130_246/0.10),transparent_65%)]" />
      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className="hud-particle"
          style={{
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
            '--duration': p.duration,
            '--delay': p.delay,
            '--drift-x': p.driftX,
            '--peak': p.peak,
          }}
        />
      ))}
    </div>
  )
}
