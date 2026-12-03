import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { parseApiError } from '../api/client.js'
import { getSocket } from '../socket/socket.js'
import { clockOffsetFrom } from '../utils/clock.js'

/*
  Live battle state for the arena and the host view.
  - Loads the battle from the server.
  - Joins the battle over Socket.io, and joins again after every reconnect, so a player who
    lost their connection or refreshed the page is straight back in the same battle.
  - Keeps the leaderboard and the timer up to date, and opens the results page when the battle ends.
  Returns { battle, clockOffset, error, notice }.
*/
export default function useBattle(roomCode) {
  const navigate = useNavigate()
  const [battle, setBattle] = useState(null)
  const [clockOffset, setClockOffset] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const applyBattle = useCallback((b) => {
    setBattle(b)
    setClockOffset(clockOffsetFrom(b.serverTime))
  }, [])

  // 1. Load the battle
  useEffect(() => {
    let cancelled = false
    api
      .get(`/rooms/${roomCode}/battle`)
      .then(({ data }) => {
        if (cancelled) return
        applyBattle(data.battle)
      })
      .catch((err) => !cancelled && setError(parseApiError(err).message))
    return () => {
      cancelled = true
    }
  }, [roomCode, applyBattle])

  // 2. Live updates
  useEffect(() => {
    const socket = getSocket()
    const goTo = (path, state) => navigate(path, { replace: true, state })

    const join = () => {
      setNotice('')
      socket.emit('battle:join', { code: roomCode })
    }
    const onUpdate = ({ battle: b }) => b.code === roomCode && applyBattle(b)
    const onTimer = (t) => {
      if (t.code !== roomCode) return
      setClockOffset(clockOffsetFrom(t.serverTime))
      setBattle((b) => b && { ...b, endsAt: t.endsAt })
    }
    const onEnded = (p) => p.code === roomCode && goTo(`/rooms/${roomCode}/results`)
    const onKicked = (p) =>
      p.code === roomCode && goTo('/dashboard', { notice: `You were removed from room ${roomCode} by the host.` })
    const onBattleError = ({ message }) => setNotice(message)
    const onConnectError = () => setNotice('Live connection lost. Reconnecting... (your code is still saved)')

    socket.on('connect', join) // also after a reconnect
    socket.on('connect_error', onConnectError)
    socket.on('battle:update', onUpdate)
    socket.on('battle:timer', onTimer)
    socket.on('battle:ended', onEnded)
    socket.on('battle:error', onBattleError)
    socket.on('lobby:kicked', onKicked)
    if (socket.connected) join()

    return () => {
      socket.emit('battle:leave', { code: roomCode })
      socket.off('connect', join)
      socket.off('connect_error', onConnectError)
      socket.off('battle:update', onUpdate)
      socket.off('battle:timer', onTimer)
      socket.off('battle:ended', onEnded)
      socket.off('battle:error', onBattleError)
      socket.off('lobby:kicked', onKicked)
    }
  }, [roomCode, navigate, applyBattle])

  // Opened after the battle ended (e.g. an old link): show the results instead
  useEffect(() => {
    if (battle?.status === 'ended') navigate(`/rooms/${roomCode}/results`, { replace: true })
  }, [battle?.status, roomCode, navigate])

  return { battle, clockOffset, error, notice }
}
