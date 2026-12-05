import { useState } from 'react'
import useBattleReviews from '../../hooks/useBattleReviews.js'
import { parseApiError } from '../../api/client.js'
import ReviewModal from './ReviewModal.jsx'
import { reviewState } from './reviewState.js'

/*
  "View AI Review" from the profile's battle history (M9): loads one player's review of one battle
  and keeps it live. canRetry: the player's own review ("Try again" after a failure).
*/
export default function BattleReviewModal({ code, userId, title, endedAt, canRetry, onClose }) {
  const { reviews, loaded, error, retry } = useBattleReviews(code, { userId })
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState('')
  const review = reviews[userId] ?? null
  const state = reviewState(review, { hasSubmission: true, endedAt })

  const tryAgain = async () => {
    setRetrying(true)
    setRetryError('')
    try {
      await retry()
    } catch (err) {
      setRetryError(parseApiError(err).message)
    } finally {
      setRetrying(false)
    }
  }

  return (
    <ReviewModal
      title={title}
      subtitle={`Room ${code}`}
      review={review}
      missing={loaded && !error && state === 'missing'}
      error={error || retryError}
      onRetry={canRetry ? tryAgain : undefined}
      retrying={retrying}
      onClose={onClose}
    />
  )
}
