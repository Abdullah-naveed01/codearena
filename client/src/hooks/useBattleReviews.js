import { useCallback, useEffect, useState } from 'react'
import api, { parseApiError } from '../api/client.js'
import { getSocket } from '../socket/socket.js'

/*
  The AI code reviews of one ended battle (M9).
  - Loads GET /api/rooms/:code/reviews (a player gets only their own; the host and admins get all).
    userId: only that player's review (the profile's "View AI Review").
  - Live: review:update arrives when a review is written. Players get theirs on their own channel;
    the host and admins ask for every review of the battle with review:watch.
  Returns { reviews: { [userId]: review }, canSeeAll, loaded, error, retry() }.
*/
export default function useBattleReviews(code, { enabled = true, userId = null } = {}) {
  const [state, setState] = useState({ reviews: {}, canSeeAll: false, loaded: false, error: '' })

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    api
      .get(`/rooms/${code}/reviews`, { params: userId ? { userId } : {} })
      .then(({ data }) => {
        if (cancelled) return
        // Keep anything that arrived over the socket while loading
        setState((s) => ({
          reviews: { ...Object.fromEntries(data.reviews.map((r) => [r.userId, r])), ...s.reviews },
          canSeeAll: data.canSeeAll,
          loaded: true,
          error: '',
        }))
      })
      .catch((err) => !cancelled && setState((s) => ({ ...s, loaded: true, error: parseApiError(err).message })))
    return () => {
      cancelled = true
    }
  }, [enabled, code, userId])

  // Live updates
  useEffect(() => {
    if (!enabled) return
    const socket = getSocket()
    const onUpdate = ({ review }) => {
      if (review.kind !== 'battle' || review.code !== code || (userId && review.userId !== userId)) return
      setState((s) => ({ ...s, reviews: { ...s.reviews, [review.userId]: review } }))
    }
    socket.on('review:update', onUpdate)
    return () => socket.off('review:update', onUpdate)
  }, [enabled, code, userId])

  // The host and admins: every review of the battle (watch again after a reconnect)
  const { canSeeAll } = state
  useEffect(() => {
    if (!enabled || !canSeeAll) return
    const socket = getSocket()
    const watch = () => socket.emit('review:watch', { code })
    socket.on('connect', watch)
    if (socket.connected) watch()
    return () => {
      socket.emit('review:unwatch', { code })
      socket.off('connect', watch)
    }
  }, [enabled, canSeeAll, code])

  // "Try again" (the player's own failed review)
  const retry = useCallback(async () => {
    const { data } = await api.post(`/rooms/${code}/reviews/retry`)
    setState((s) => ({ ...s, reviews: { ...s.reviews, [data.review.userId]: data.review } }))
  }, [code])

  return { ...state, retry }
}
