import { Navigate, Route, Routes } from 'react-router-dom'
import Navbar from './components/common/Navbar.jsx'
import ProtectedRoute from './components/common/ProtectedRoute.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/auth/Login.jsx'
import Signup from './pages/auth/Signup.jsx'
import Dashboard from './pages/Dashboard.jsx'
import CreateRoom from './pages/rooms/CreateRoom.jsx'
import Lobby from './pages/rooms/Lobby.jsx'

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
        </Route>

        {/* Only hosts */}
        <Route element={<ProtectedRoute roles={['host']} />}>
          <Route path="/rooms/new" element={<CreateRoom />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}
