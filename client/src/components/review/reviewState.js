// Reviews are queued a moment after the battle ends; a battle older than this with no review
// ended before AI reviews existed (or the player had no submission)
const QUEUE_GRACE_MS = 10 * 60 * 1000

/*
  What to show for one player's AI review (M9):
  'none' (no submission) | 'loading' | 'ready' | 'failed' | 'missing' (an old battle without reviews)
*/
export function reviewState(review, { hasSubmission, endedAt }) {
  if (!hasSubmission) return 'none'
  if (!review) return Date.now() - new Date(endedAt).getTime() < QUEUE_GRACE_MS ? 'loading' : 'missing'
  if (review.status === 'pending') return 'loading'
  return review.status // 'ready' | 'failed'
}
