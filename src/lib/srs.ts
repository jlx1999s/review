import { addDays } from '@/lib/date'
import type { ReviewRating, ReviewState } from '@/types/models'

const ratingToQuality: Record<ReviewRating, number> = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
}

export const createInitialReviewState = (cardId: string): ReviewState => ({
  cardId,
  dueAt: new Date().toISOString(),
  interval: 0,
  repetition: 0,
  ease: 2.5,
  lastReviewedAt: null,
  totalReviews: 0,
})

export const applySm2Review = (current: ReviewState, rating: ReviewRating): ReviewState => {
  const quality = ratingToQuality[rating]
  const now = new Date()
  let repetition = current.repetition
  let interval = current.interval
  const ease = Math.max(
    1.3,
    current.ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)),
  )

  if (quality < 3) {
    repetition = 0
    interval = 1
  } else {
    repetition += 1
    if (repetition === 1) interval = 1
    else if (repetition === 2) interval = 6
    else interval = Math.round(current.interval * ease)
  }

  return {
    cardId: current.cardId,
    dueAt: addDays(now, interval).toISOString(),
    interval,
    repetition,
    ease,
    lastReviewedAt: now.toISOString(),
    totalReviews: current.totalReviews + 1,
  }
}
