import { lazy, Suspense } from 'react'
import { Navigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'
import { homePath } from '../utils/roles.js'

const Landing = lazy(() => import('./Landing.jsx'))

// A plain dark screen while the landing page or the logged-in user is loading (no flash of content)
function Blank() {
  return <div className="min-h-screen bg-hud-950" />
}

/*
  "/": logged-out visitors get the landing page; logged-in users go straight to their home page
  (the same place they land after login: admins to /admin, everyone else to /dashboard).
*/
export default function Home() {
  const { user, loading } = useAuth()
  if (loading) return <Blank />
  if (user) return <Navigate to={homePath(user)} replace />
  return (
    <Suspense fallback={<Blank />}>
      <Landing />
    </Suspense>
  )
}
