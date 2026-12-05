import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { TOKEN_KEY } from '../api/client.js'
import { AuthContext } from './authContext.js'
import { disconnectSocket, getSocket } from '../socket/socket.js'

export default function AuthProvider({ children }) {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  // True until we know whether a saved token is still valid
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)))
  // A message for the login page, e.g. "Your account has been banned. Reason: ..." (M12)
  const [notice, setNotice] = useState('')

  // On page load or refresh: if a token is saved, ask the server who we are
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    api
      .get('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch((err) => {
        // Only forget the token if the server rejected it (401), or the account is banned (403, M12),
        // not if the server is down
        if ([401, 403].includes(err.response?.status)) localStorage.removeItem(TOKEN_KEY)
        if (err.response?.data?.banned) setNotice(err.response.data.message)
      })
      .finally(() => setLoading(false))
  }, [])

  const saveSession = (data) => {
    localStorage.setItem(TOKEN_KEY, data.token)
    setNotice('')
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
      // Keep the current user; the next page load tries again (a ban is handled below)
    }
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    disconnectSocket()
    setUser(null)
  }, [])

  const clearNotice = useCallback(() => setNotice(''), [])

  /*
    M12: banned while logged in. Three ways to find out, so every open page logs out:
    1. account:banned on the socket: the server tells every open page at once.
    2. A socket that cannot (re)connect because the account is banned (connect_error, err.data.banned).
    3. Any API request answered with 403 { banned: true }.
    Each one clears the token and opens the login page with the server's message.
  */
  const forceLogout = useCallback(
    (message) => {
      logout()
      setNotice(message)
      navigate('/login', { replace: true })
    },
    [logout, navigate]
  )
  const forceLogoutRef = useRef(forceLogout)
  useEffect(() => {
    forceLogoutRef.current = forceLogout
  }, [forceLogout])

  // 1 + 2: one socket for the whole app while logged in, so even pages without live updates hear a ban
  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    const socket = getSocket()
    const onBanned = ({ message }) => forceLogoutRef.current(message)
    const onConnectError = (err) => err.data?.banned && forceLogoutRef.current(err.message)
    socket.on('account:banned', onBanned)
    socket.on('connect_error', onConnectError)
    return () => {
      socket.off('account:banned', onBanned)
      socket.off('connect_error', onConnectError)
    }
  }, [userId])

  // 3: any API request
  useEffect(() => {
    const id = api.interceptors.response.use(undefined, (err) => {
      const data = err.response?.data
      // Only when logged in: a failed login shows its own message in the form
      if (err.response?.status === 403 && data?.banned && localStorage.getItem(TOKEN_KEY)) {
        forceLogoutRef.current(data.message)
      }
      return Promise.reject(err)
    })
    return () => api.interceptors.response.eject(id)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refreshUser, notice, clearNotice }),
    [user, loading, login, register, logout, refreshUser, notice, clearNotice]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
