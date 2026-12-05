import { MotionConfig } from 'framer-motion'
import { useEffect, useState } from 'react'
import api from '../api/client.js'
import HudBackground from '../components/hud/HudBackground.jsx'
import CallToAction from '../components/landing/CallToAction.jsx'
import Features from '../components/landing/Features.jsx'
import Footer from '../components/landing/Footer.jsx'
import Hero from '../components/landing/Hero.jsx'
import HowItWorks from '../components/landing/HowItWorks.jsx'
import LandingNavbar from '../components/landing/LandingNavbar.jsx'
import Roles from '../components/landing/Roles.jsx'

/*
  The public landing page at "/" (logged-out users only: Home.jsx sends logged-in users to their
  home page). Lazy-loaded, so framer-motion is only downloaded by visitors who see it.
  MotionConfig reducedMotion="user": no slide/scale animations for users who prefer reduced motion.
*/
export default function Landing() {
  // The same server health check as the old home page, shown as a status badge in the hero
  const [serverStatus, setServerStatus] = useState('checking') // 'checking' | 'connected' | 'error'
  useEffect(() => {
    api
      .get('/health')
      .then(() => setServerStatus('connected'))
      .catch(() => setServerStatus('error'))
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative isolate min-h-screen text-slate-100">
        <HudBackground />
        <LandingNavbar />
        <main>
          <Hero serverStatus={serverStatus} />
          <Features />
          <HowItWorks />
          <Roles />
          <CallToAction />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  )
}
