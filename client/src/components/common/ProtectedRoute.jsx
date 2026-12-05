import { Navigate, Outlet, useLocation } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import { homePath } from '../../utils/roles.js'

// Wrap routes that need login. Optional roles: <ProtectedRoute roles={['admin']} />
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <p className="text-center text-slate-400 mt-20">Loading...</p>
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
