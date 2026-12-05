import { useEffect, useState } from 'react'

/*
  true once the element has scrolled into view (plain IntersectionObserver, no animation library,
  so pages that use it stay small). Old browsers without IntersectionObserver count as "in view".
*/
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

const noObserver = () => typeof IntersectionObserver === 'undefined'

export default function useInViewOnce(ref) {
  const [inView, setInView] = useState(noObserver)
  useEffect(() => {
    const el = ref.current
    if (!el || inView) return undefined
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setInView(true)
        observer.disconnect()
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, inView])
  return inView
}
