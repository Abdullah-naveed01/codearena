import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AppShell from './components/shell/AppShell.jsx'
import { PageSkeleton } from './components/hud/Skeleton.jsx'
import ProtectedRoute from './components/common/ProtectedRoute.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/auth/Login.jsx'
import Signup from './pages/auth/Signup.jsx'
import Dashboard from './pages/Dashboard.jsx'
import CreateRoom from './pages/rooms/CreateRoom.jsx'
import Lobby from './pages/rooms/Lobby.jsx'
import HostView from './pages/battle/HostView.jsx'
import Results from './pages/battle/Results.jsx'
import GlobalLeaderboard from './pages/GlobalLeaderboard.jsx'
import PracticeList from './pages/practice/PracticeList.jsx'
import { loadPracticeArena } from './pages/practice/loadPracticeArena.js'
import MyRooms from './pages/host/MyRooms.jsx'
import { PLAYING_ROLES } from './utils/roles.js'

// Loaded only when a battle opens: the Monaco editor is large, so other pages stay fast
const BattleArena = lazy(() => import('./pages/battle/BattleArena.jsx'))
// Loaded only when a profile opens: the chart library (Recharts) is large too
const Profile = lazy(() => import('./pages/profile/Profile.jsx'))
// The practice arena uses the Monaco editor too
const PracticeArena = lazy(loadPracticeArena)
// Class analytics uses Recharts too
const ClassAnalytics = lazy(() => import('./pages/host/ClassAnalytics.jsx'))
// The admin panel (M12) has a chart too, and only admins ever open it
const AdminPanel = lazy(() => import('./pages/admin/AdminPanel.jsx'))

// HUD pages with their own header (landing, login, signup): no app shell (sidebar / top bar) there
const FULL_SCREEN_PAGES = ['/', '/login', '/signup']

export default function App() {
  const { pathname } = useLocation()
  const fullScreen = FULL_SCREEN_PAGES.includes(pathname)
  const routes = (
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Only logged-in users */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          {/* Hosts, and admins read-only (M12); players are sent on to the arena */}
          <Route path="/rooms/:code/host" element={<HostView />} />
          <Route path="/rooms/:code/results" element={<Results />} />
          <Route path="/leaderboard" element={<GlobalLeaderboard />} />
          <Route path="/practice" element={<PracticeList />} />
          <Route
            path="/practice/:problemId"
            element={
              <Suspense fallback={<PageSkeleton label="Loading practice" />}>
                <PracticeArena />
              </Suspense>
            }
          />
          <Route
            path="/profile/:userId"
            element={
              <Suspense fallback={<PageSkeleton label="Loading profile" />}>
                <Profile />
              </Suspense>
            }
          />
        </Route>

        {/* Playing: hosts and players, never admins (M12: admins manage the platform and do not play) */}
        <Route element={<ProtectedRoute roles={PLAYING_ROLES} />}>
          <Route path="/rooms/:code" element={<Lobby />} />
          <Route
            path="/rooms/:code/battle"
            element={
              <Suspense fallback={<PageSkeleton label="Loading battle" />}>
                <BattleArena />
              </Suspense>
            }
          />
        </Route>

        {/* Only hosts */}
        <Route element={<ProtectedRoute roles={['host']} />}>
          <Route path="/rooms/new" element={<CreateRoom />} />
          {/* M11 Teacher dashboard */}
          <Route path="/my-rooms" element={<MyRooms />} />
          <Route
            path="/analytics"
            element={
              <Suspense fallback={<PageSkeleton label="Loading analytics" />}>
                <ClassAnalytics />
              </Suspense>
            }
          />
        </Route>

        {/* Only admins (M12) */}
        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route
            path="/admin"
            element={
              <Suspense fallback={<PageSkeleton label="Loading admin panel" />}>
                <AdminPanel />
              </Suspense>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
  )

  // Logged-in pages get the HUD app shell (sidebar, top bar, status strip)
  if (fullScreen) return <div className="min-h-screen bg-hud-950 text-white">{routes}</div>
  return <AppShell>{routes}</AppShell>
}
