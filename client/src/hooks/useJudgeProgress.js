import { useEffect, useState } from 'react'
import { getSocket } from '../socket/socket.js'

/*
  Live progress of the player's Run / Submit while the judge works on it (judge:progress over Socket.io):
  { stage: 'sending' | 'queue' | 'running' | 'retrying', seconds, backend: 'main' | 'backup' | 'local' }.
  The server sends it to this user only, and a user has one run at a time.
  A local clock keeps the seconds moving between server updates, so the screen never looks frozen.
  judging: true while a Run / Submit request is in progress.
*/
export default function useJudgeProgress(judging) {
  const [progress, setProgress] = useState(null) // the latest update + when it arrived
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!judging) return
    const socket = getSocket()
    const onProgress = (p) => setProgress({ ...p, receivedAt: Date.now() })
    socket.on('judge:progress', onProgress)
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      socket.off('judge:progress', onProgress)
      clearInterval(timer)
      setProgress(null)
    }
  }, [judging])

  if (!judging || !progress) return null
  return { ...progress, seconds: progress.seconds + Math.max(0, Math.floor((now - progress.receivedAt) / 1000)) }
}

// "In queue... 12 s" and friends
export function describeProgress(progress) {
  if (!progress) return null
  const backup = progress.backend === 'backup' ? ' (backup judge)' : ''
  const time = `${progress.seconds} s`
  switch (progress.stage) {
    case 'sending':
      return `Sending your code to the judge${backup}... ${time}`
    case 'queue':
      return `In queue${backup}... ${time}`
    case 'running':
      return `Running tests${backup}... ${time}`
    case 'retrying':
      return `The judge is slow, trying again${backup}... ${time} (this does not use an attempt)`
    default:
      return `Judging... ${time}`
  }
}
