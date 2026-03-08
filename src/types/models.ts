export type Difficulty = '初级' | '中级' | '高级'

export type CardType = '概念卡' | '追问卡' | '易错卡'

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy'

export interface Question {
  id: string
  title: string
  prompt: string
  answer: string
  tags: string[]
  company: string
  role: string
  difficulty: Difficulty
  archivedAt?: string
  createdAt: string
  updatedAt: string
}

export interface Flashcard {
  id: string
  questionId: string
  front: string
  back: string
  type: CardType
  createdAt: string
}

export interface ReviewState {
  cardId: string
  dueAt: string
  interval: number
  repetition: number
  ease: number
  lastReviewedAt: string | null
  totalReviews: number
}

export interface Attempt {
  id: string
  questionId: string
  confidence: 1 | 2 | 3 | 4 | 5
  notes: string
  createdAt: string
}

export interface AppState {
  questions: Question[]
  flashcards: Flashcard[]
  reviewMap: Record<string, ReviewState>
  attempts: Attempt[]
}
