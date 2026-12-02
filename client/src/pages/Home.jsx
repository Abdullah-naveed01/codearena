import { useEffect, useState } from 'react'
import api from '../api/client.js'

export default function Home() {
  const [status, setStatus] = useState('checking') // 'checking' | 'connected' | 'error'

  useEffect(() => {
    api
      .get('/health')
      .then(() => setStatus('connected'))
      .catch(() => setStatus('error'))
  }, [])

  const styles = {
    checking: 'bg-yellow-500/20 text-yellow-300',
    connected: 'bg-green-500/20 text-green-300',
    error: 'bg-red-500/20 text-red-300',
  }
  const labels = {
    checking: 'Checking server...',
    connected: 'Server connected',
    error: 'Server not reachable',
  }

  return (
    <main className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center gap-6">
      <h1 className="text-5xl font-bold">CodeArena</h1>
      <p className="text-slate-400">Real-time multiplayer coding battles</p>
      <span className={`px-4 py-2 rounded-full text-sm font-medium ${styles[status]}`}>
        {labels[status]}
      </span>
    </main>
  )
}
