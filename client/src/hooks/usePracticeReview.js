import { useCallback, useEffect, useState } from 'react'
import api, { parseApiError } from '../api/client.js'
import { getSocket } from '../socket/socket.js'

/*
  "Get AI Review" for one practice submission (M9).
  submissionId: the latest Accepted / Wrong Answer submit, or null.
  - Loads an existing review of it (each submission is reviewed only once).
  - request(): asks for the review (or "Try again" after a failure); limited to a few a day.
    Returns true when the server accepted the request.
  - The review arrives over Socket.io (review:update) when the AI is done.
  Returns { review, left, error, requesting, request }.
*/
export default function usePracticeReview(submissionId, initialLeft) {
  const [state, setState] = useState({ submissionId: null, review: null, left: null, error: '' })
  const [requesting, setRequesting] = useState(false)

  useEffect(() => {
    if (!submissionId) return
    let cancelled = false
    api
      .get(`/practice/submissions/${submissionId}/review`)
      .then(({ data }) => !cancelled && setState({ submissionId, review: data.review, left: data.left, error: '' }))
      .catch(() => {}) // the button still works; the POST reports any problem
    return () => {
      cancelled = true
    }
  }, [submissionId])

  useEffect(() => {
    const socket = getSocket()
    const onUpdate = ({ review }) => {
      if (review.kind !== 'practice') return
      setState((s) => (review.practiceSubmissionId === s.submissionId ? { ...s, review } : s))
    }
    socket.on('review:update', onUpdate)
    return () => socket.off('review:update', onUpdate)
  }, [])

  const request = useCallback(async () => {
    if (!submissionId) return false
    setRequesting(true)
    try {
      const { data } = await api.post(`/practice/submissions/${submissionId}/review`)
      // Keep a newer review that already came over the socket
      setState((s) => ({
        submissionId,
        review: s.submissionId === submissionId && s.review?.status === 'ready' ? s.review : data.review,
        left: data.left,
        error: '',
      }))
      return true
    } catch (err) {
      setState((s) => ({ ...s, submissionId, error: parseApiError(err).message }))
      return false
    } finally {
      setRequesting(false)
    }
  }, [submissionId])

  // Only what belongs to the current submission
  const current = state.submissionId === submissionId
  return {
    review: current ? state.review : null,
    left: state.left ?? initialLeft, // from the server's latest answer, else from the problem page
    error: current ? state.error : '',
    requesting,
    request,
  }
}
