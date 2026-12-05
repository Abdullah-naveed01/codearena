import { useEffect, useRef, useState } from 'react'
import useInViewOnce, { prefersReducedMotion } from './useInViewOnce.js'

/*
  A number that counts up from 0 when it scrolls into view (once).
  <AnimatedNumber value={1200} duration={1.4} className="font-display" />
  A plain requestAnimationFrame loop with an ease-out curve (no animation library). With
  "reduce motion" it shows the final value at once. Non-numbers (null, '—') are shown as they are.
*/
const easeOut = (t) => 1 - (1 - t) ** 3

export default function AnimatedNumber({ value, duration = 1.2, format = (n) => Math.round(n).toLocaleString(), className = '' }) {
  const ref = useRef(null)
  const inView = useInViewOnce(ref)
  const [reduceMotion] = useState(prefersReducedMotion)
  const [shown, setShown] = useState(0)
  const numeric = typeof value === 'number' && Number.isFinite(value)

  useEffect(() => {
    if (!inView || reduceMotion || !numeric) return undefined
    let frame
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min((now - start) / (duration * 1000), 1)
      setShown(value * easeOut(t))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [inView, reduceMotion, numeric, value, duration])

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {numeric ? format(reduceMotion ? value : shown) : value}
    </span>
  )
}
