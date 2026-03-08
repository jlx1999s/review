import { createInitialReviewState } from '@/lib/srs'
import type { AppState, Flashcard, Question } from '@/types/models'

const now = new Date().toISOString()

const seedQuestions: Question[] = [
  {
    id: crypto.randomUUID(),
    title: '说一下浏览器缓存策略',
    prompt: '从强缓存和协商缓存两个层面，解释浏览器缓存命中过程与常见响应头。',
    answer:
      '强缓存优先通过 Expires 或 Cache-Control 命中；未命中后进入协商缓存，通过 ETag/If-None-Match 或 Last-Modified/If-Modified-Since 校验资源是否更新，返回 304 或新资源。',
    tags: ['浏览器', '网络', '缓存'],
    company: '通用',
    role: '前端工程师',
    difficulty: '中级',
    archivedAt: now,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: crypto.randomUUID(),
    title: 'React 中 useMemo 和 useCallback 区别',
    prompt: '分别在什么情况下使用 useMemo 与 useCallback，误用会带来哪些问题？',
    answer:
      'useMemo 缓存计算结果，useCallback 缓存函数引用。只有在依赖稳定且重渲染成本较高时才值得使用，滥用会增加心智与比较开销。',
    tags: ['React', '性能优化'],
    company: '通用',
    role: '前端工程师',
    difficulty: '中级',
    archivedAt: now,
    createdAt: now,
    updatedAt: now,
  },
]

const seedCards: Flashcard[] = seedQuestions.map((question) => ({
  id: crypto.randomUUID(),
  questionId: question.id,
  front: question.title,
  back: question.answer,
  type: '概念卡',
  createdAt: now,
}))

const reviewMap = Object.fromEntries(
  seedCards.map((card) => [card.id, createInitialReviewState(card.id)]),
)

export const seedState: AppState = {
  questions: seedQuestions,
  flashcards: seedCards,
  reviewMap,
  attempts: [],
}
