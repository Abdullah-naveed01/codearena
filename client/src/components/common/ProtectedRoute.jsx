import { Navigate, Outlet, useLocation } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import { homePath } from '../../utils/roles.js'
import { PageSkeleton } from '../hud/Skeleton.jsx'

// Wrap routes that need login. Optional roles: <ProtectedRoute roles={['admin']} />
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <PageSkeleton label="Loading" />
  }

  if (!user) {
    // Remember where they wanted to go, so Login can send them back there
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={homePath(user)} replace />
  }

  return <Outlet />
}
