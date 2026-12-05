import { useCallback, useEffect, useRef, useState } from 'react'
import api, { parseApiError } from '../api/client.js'
import { getSocket } from '../socket/socket.js'

/*
  Suspicious activity and plagiarism flags of one battle (M12), for its host and for admins.
  - Loads GET /api/rooms/:code/anticheat.
  - live: listens for anticheat:update (sent to the host when a player switches tab or pastes): the counts
    change at once, and the timeline is reloaded a moment later.
  - waitForPlagiarism: the check runs right after the battle ends, so if it has not run yet, ask again
    a few times.
  Returns { report, error, reload }. report: { counts, timeline, plagiarism, plagiarismCheckedAt }
*/
const TIMELINE_RELOAD_DELAY_MS = 2000
const PLAGIARISM_RETRY_MS = 3000
const PLAGIARISM_RETRIES = 5

export default function useAntiCheatReport(roomCode, { enabled = true, live = false, waitForPlagiarism = false } = {}) {
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0) // bumped by reload()
  const retries = useRef(0)
  const reload = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    api
      .get(`/rooms/${roomCode}/anticheat`)
      .then(({ data }) => {
        if (cancelled) return
        setReport(data)
        setError('')
      })
      .catch((err) => !cancelled && setError(parseApiError(err).message))
    return () => {
      cancelled = true
    }
  }, [enabled, roomCode, version])

  // Live counts while the battle runs (only the host receives these events)
  useEffect(() => {
    if (!enabled || !live) return
    const socket = getSocket()
    let timer = null
    const onUpdate = ({ code, counts }) => {
      if (code !== roomCode) return
      setReport((r) => r && { ...r, counts })
      clearTimeout(timer)
      timer = setTimeout(reload, TIMELINE_RELOAD_DELAY_MS)
    }
    socket.on('anticheat:update', onUpdate)
    return () => {
      clearTimeout(timer)
      socket.off('anticheat:update', onUpdate)
    }
  }, [enabled, live, roomCode, reload])

  // After the battle: the plagiarism check may still be running
  useEffect(() => {
    if (!waitForPlagiarism || !report || report.plagiarismCheckedAt || retries.current >= PLAGIARISM_RETRIES) return
    const timer = setTimeout(() => {
      retries.current += 1
      reload()
    }, PLAGIARISM_RETRY_MS)
    return () => clearTimeout(timer)
  }, [waitForPlagiarism, report, reload])

  return { report, error, reload }
}
