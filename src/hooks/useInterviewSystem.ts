import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isDue } from '@/lib/date'
import { interviewApi } from '@/lib/interviewApi'
import { seedState } from '@/lib/seed'
import { applySm2Review, createInitialReviewState } from '@/lib/srs'
import type {
  AppState,
  Attempt,
  CardType,
  Flashcard,
  Question,
  ReviewRating,
} from '@/types/models'

const STORAGE_KEY = 'interview-review-app-state'

type NewQuestionInput = {
  prompt: string
  answer: string
}

type NewCardInput = {
  questionId: string
  front: string
  back: string
  type: CardType
}

type NewAttemptInput = {
  questionId: string
  confidence: 1 | 2 | 3 | 4 | 5
  notes: string
}

type UpdateQuestionInput = {
  id: string
  prompt: string
  answer: string
}

type Action =
  | { type: 'hydrate'; payload: AppState }
  | { type: 'add_question'; payload: NewQuestionInput }
  | { type: 'update_question'; payload: UpdateQuestionInput }
  | { type: 'delete_question'; payload: { id: string } }
  | { type: 'add_card'; payload: NewCardInput }
  | { type: 'generate_card'; payload: { questionId: string } }
  | { type: 'review_card'; payload: { cardId: string; rating: ReviewRating } }
  | { type: 'add_attempt'; payload: NewAttemptInput }

const toQuestionTitle = (prompt: string) => (prompt.length > 18 ? `${prompt.slice(0, 18)}...` : prompt)

const reducer = (state: AppState, action: Action): AppState => {
  switch (action.type) {
    case 'hydrate':
      return action.payload
    case 'add_question': {
      const now = new Date().toISOString()
      const prompt = action.payload.prompt.trim()
      const answer = action.payload.answer.trim()
      const title = toQuestionTitle(prompt)
      const question: Question = {
        id: crypto.randomUUID(),
        title,
        prompt,
        answer,
        tags: [],
        company: '通用',
        role: '前端工程师',
        difficulty: '中级',
        archivedAt: now,
        createdAt: now,
        updatedAt: now,
      }
      const card: Flashcard = {
        id: crypto.randomUUID(),
        questionId: question.id,
        front: question.title,
        back: question.answer,
        type: '概念卡',
        createdAt: now,
      }
      return {
        ...state,
        questions: [question, ...state.questions],
        flashcards: [card, ...state.flashcards],
        reviewMap: {
          ...state.reviewMap,
          [card.id]: createInitialReviewState(card.id),
        },
      }
    }
    case 'update_question': {
      const now = new Date().toISOString()
      const prompt = action.payload.prompt.trim()
      const answer = action.payload.answer.trim()
      const title = toQuestionTitle(prompt)
      const target = state.questions.find((item) => item.id === action.payload.id)
      if (!target || !prompt || !answer) return state
      return {
        ...state,
        questions: state.questions.map((item) =>
          item.id === action.payload.id
            ? {
                ...item,
                title,
                prompt,
                answer,
                updatedAt: now,
              }
            : item,
        ),
        flashcards: state.flashcards.map((card) =>
          card.questionId === action.payload.id && card.type === '概念卡'
            ? {
                ...card,
                front: title,
                back: answer,
              }
            : card,
        ),
      }
    }
    case 'delete_question': {
      const relatedCardIds = state.flashcards
        .filter((card) => card.questionId === action.payload.id)
        .map((card) => card.id)
      const nextReviewMap = { ...state.reviewMap }
      for (const cardId of relatedCardIds) {
        delete nextReviewMap[cardId]
      }
      return {
        ...state,
        questions: state.questions.filter((item) => item.id !== action.payload.id),
        flashcards: state.flashcards.filter((card) => card.questionId !== action.payload.id),
        attempts: state.attempts.filter((attempt) => attempt.questionId !== action.payload.id),
        reviewMap: nextReviewMap,
      }
    }
    case 'add_card': {
      const card: Flashcard = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        ...action.payload,
      }
      return {
        ...state,
        flashcards: [card, ...state.flashcards],
        reviewMap: {
          ...state.reviewMap,
          [card.id]: createInitialReviewState(card.id),
        },
      }
    }
    case 'generate_card': {
      const question = state.questions.find((item) => item.id === action.payload.questionId)
      if (!question) return state
      const card: Flashcard = {
        id: crypto.randomUUID(),
        questionId: question.id,
        front: question.title,
        back: question.answer,
        type: '概念卡',
        createdAt: new Date().toISOString(),
      }
      return {
        ...state,
        flashcards: [card, ...state.flashcards],
        reviewMap: {
          ...state.reviewMap,
          [card.id]: createInitialReviewState(card.id),
        },
      }
    }
    case 'review_card': {
      const current = state.reviewMap[action.payload.cardId] ?? createInitialReviewState(action.payload.cardId)
      const next = applySm2Review(current, action.payload.rating)
      return {
        ...state,
        reviewMap: {
          ...state.reviewMap,
          [action.payload.cardId]: next,
        },
      }
    }
    case 'add_attempt': {
      const attempt: Attempt = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        ...action.payload,
      }
      return {
        ...state,
        attempts: [attempt, ...state.attempts],
      }
    }
    default:
      return state
  }
}

const isAppState = (payload: unknown): payload is AppState => {
  if (!payload || typeof payload !== 'object') return false
  const candidate = payload as Partial<AppState>
  return (
    Array.isArray(candidate.questions) &&
    Array.isArray(candidate.flashcards) &&
    Array.isArray(candidate.attempts) &&
    typeof candidate.reviewMap === 'object' &&
    candidate.reviewMap !== null
  )
}

const parsePersistedState = () => {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return seedState
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!isAppState(parsed)) return seedState
    return parsed
  } catch {
    return seedState
  }
}

export const useInterviewSystem = () => {
  const [state, setState] = useState(() => parsePersistedState())
  const syncQueueRef = useRef<Promise<void>>(Promise.resolve())

  const persistLocalState = useCallback((next: AppState) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }, [])

  const enqueueRemoteSync = useCallback((next: AppState) => {
    syncQueueRef.current = syncQueueRef.current.then(async () => {
      try {
        const synced = await interviewApi.saveState(next)
        persistLocalState(synced)
      } catch {
        return
      }
    })
  }, [persistLocalState])

  const applyAction = useCallback((action: Action) => {
    setState((prev) => {
      const next = reducer(prev, action)
      persistLocalState(next)
      void enqueueRemoteSync(next)
      return next
    })
  }, [enqueueRemoteSync, persistLocalState])

  useEffect(() => {
    let cancelled = false
    const syncFromRemote = async () => {
      try {
        const remoteState = await interviewApi.getState()
        if (!remoteState) return
        if (cancelled) return
        setState(remoteState)
        persistLocalState(remoteState)
      } catch {
        return
      }
    }
    void syncFromRemote()
    return () => {
      cancelled = true
    }
  }, [persistLocalState])

  const dueCards = useMemo(() => {
    return state.flashcards
      .filter((card) => {
        const reviewState = state.reviewMap[card.id]
        if (!reviewState) return true
        return isDue(reviewState.dueAt)
      })
      .sort((a, b) => {
        const aDue = state.reviewMap[a.id]?.dueAt ?? new Date(0).toISOString()
        const bDue = state.reviewMap[b.id]?.dueAt ?? new Date(0).toISOString()
        return new Date(aDue).getTime() - new Date(bDue).getTime()
      })
  }, [state.flashcards, state.reviewMap])

  const stats = useMemo(() => {
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    const mastered = Object.values(state.reviewMap).filter((item) => item.interval >= 14).length
    const reviewedToday = Object.values(state.reviewMap).filter((item) => {
      if (!item.lastReviewedAt) return false
      return new Date(item.lastReviewedAt).getTime() >= startOfToday.getTime()
    }).length
    const avgConfidence =
      state.attempts.length === 0
        ? 0
        : state.attempts.reduce((sum, item) => sum + item.confidence, 0) / state.attempts.length
    const tags = state.questions.flatMap((item) => item.tags)
    const tagMap = tags.reduce<Record<string, number>>((acc, tag) => {
      acc[tag] = (acc[tag] ?? 0) + 1
      return acc
    }, {})

    return {
      questionCount: state.questions.length,
      cardCount: state.flashcards.length,
      dueCount: dueCards.length,
      reviewedToday,
      masteredCount: mastered,
      completionRate:
        state.flashcards.length === 0
          ? 0
          : Number(((reviewedToday / state.flashcards.length) * 100).toFixed(1)),
      avgConfidence: Number(avgConfidence.toFixed(2)),
      topTags: Object.entries(tagMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5),
    }
  }, [dueCards.length, state.attempts, state.flashcards.length, state.questions, state.reviewMap])

  const recentAttempts = useMemo(() => {
    return state.attempts.slice(0, 5)
  }, [state.attempts])

  return {
    state,
    dueCards,
    stats,
    recentAttempts,
    addQuestion: (payload: NewQuestionInput) => applyAction({ type: 'add_question', payload }),
    updateQuestion: (payload: UpdateQuestionInput) => applyAction({ type: 'update_question', payload }),
    deleteQuestion: (id: string) => applyAction({ type: 'delete_question', payload: { id } }),
    addCard: (payload: NewCardInput) => applyAction({ type: 'add_card', payload }),
    generateCard: (questionId: string) => applyAction({ type: 'generate_card', payload: { questionId } }),
    reviewCard: (cardId: string, rating: ReviewRating) =>
      applyAction({ type: 'review_card', payload: { cardId, rating } }),
    addAttempt: (payload: NewAttemptInput) => applyAction({ type: 'add_attempt', payload }),
    resetState: () => applyAction({ type: 'hydrate', payload: seedState }),
    importState: (payload: AppState) => applyAction({ type: 'hydrate', payload }),
    exportState: () => JSON.stringify(state, null, 2),
  }
}
