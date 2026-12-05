import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Navbar from './components/common/Navbar.jsx'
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

// Loaded only when a battle opens: the Monaco editor is large, so other pages stay fast
const BattleArena = lazy(() => import('./pages/battle/BattleArena.jsx'))
// Loaded only when a profile opens: the chart library (Recharts) is large too
const Profile = lazy(() => import('./pages/profile/Profile.jsx'))
// The practice arena uses the Monaco editor too
const PracticeArena = lazy(loadPracticeArena)
// Class analytics uses Recharts too
const ClassAnalytics = lazy(() => import('./pages/host/ClassAnalytics.jsx'))

export default function App() {
  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Only logged-in users */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/rooms/:code" element={<Lobby />} />
          <Route path="/rooms/:code/host" element={<HostView />} />
          <Route path="/rooms/:code/results" element={<Results />} />
          <Route path="/leaderboard" element={<GlobalLeaderboard />} />
          <Route path="/practice" element={<PracticeList />} />
          <Route
            path="/practice/:problemId"
            element={
              <Suspense fallback={<p className="text-center text-slate-400 mt-20">Loading practice...</p>}>
                <PracticeArena />
              </Suspense>
            }
          />
          <Route
            path="/profile/:userId"
            element={
              <Suspense fallback={<p className="text-center text-slate-400 mt-20">Loading profile...</p>}>
                <Profile />
              </Suspense>
            }
          />
          <Route
            path="/rooms/:code/battle"
            element={
              <Suspense fallback={<p className="text-center text-slate-400 mt-20">Loading battle...</p>}>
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
              <Suspense fallback={<p className="text-center text-slate-400 mt-20">Loading analytics...</p>}>
                <ClassAnalytics />
              </Suspense>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}
