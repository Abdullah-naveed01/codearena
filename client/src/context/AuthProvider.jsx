import { useCallback, useEffect, useMemo, useState } from 'react'
import api, { TOKEN_KEY } from '../api/client.js'
import { AuthContext } from './authContext.js'
import { disconnectSocket } from '../socket/socket.js'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // True until we know whether a saved token is still valid
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)))

  // On page load or refresh: if a token is saved, ask the server who we are
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    api
      .get('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch((err) => {
        // Only forget the token if the server rejected it, not if the server is down
        if (err.response?.status === 401) localStorage.removeItem(TOKEN_KEY)
      })
      .finally(() => setLoading(false))
  }, [])

  const saveSession = (data) => {
    localStorage.setItem(TOKEN_KEY, data.token)
    setUser(data.user)
    return data.user
  }

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password })
    return saveSession(res.data)
  }, [])

  const register = useCallback(async (fields) => {
    const res = await api.post('/auth/register', fields)
    return saveSession(res.data)
  }, [])

  // Load the user again, e.g. after a battle changed their rating
  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get('/auth/me')
      setUser(res.data.user)
    } catch {
      // Keep the current user; the next page load tries again
    }
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    disconnectSocket()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refreshUser }),
    [user, loading, login, register, logout, refreshUser]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
