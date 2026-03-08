import { useCallback, useEffect, useMemo, useState } from 'react'
import { formatDateTime } from '@/lib/date'
import type { Flashcard, Question, ReviewRating, ReviewState } from '@/types/models'

interface ReviewPanelProps {
  dueCards: Flashcard[]
  reviewMap: Record<string, ReviewState>
  questions: Question[]
  reviewCard: (cardId: string, rating: ReviewRating) => void
}

const ratingLabels: Array<{ value: ReviewRating; text: string }> = [
  { value: 'again', text: 'Again' },
  { value: 'hard', text: 'Hard' },
  { value: 'good', text: 'Good' },
  { value: 'easy', text: 'Easy' },
]

const imagePattern = /!\[([^\]]*)\]\(([^)]+)\)/g

const renderAnswerContent = (content: string) => {
  const nodes: Array<{ type: 'text'; value: string } | { type: 'image'; alt: string; src: string }> = []
  let cursor = 0
  let match = imagePattern.exec(content)
  while (match) {
    if (match.index > cursor) {
      nodes.push({ type: 'text', value: content.slice(cursor, match.index) })
    }
    nodes.push({
      type: 'image',
      alt: match[1].trim() || '复习答案图片',
      src: match[2].trim(),
    })
    cursor = match.index + match[0].length
    match = imagePattern.exec(content)
  }
  if (cursor < content.length) {
    nodes.push({ type: 'text', value: content.slice(cursor) })
  }
  if (nodes.length === 0) {
    nodes.push({ type: 'text', value: content })
  }
  imagePattern.lastIndex = 0
  return (
    <div className="answer-rich-content">
      {nodes.map((node, index) =>
        node.type === 'text' ? (
          <p key={`${node.type}-${index}`} className="answer-text-block">
            {node.value}
          </p>
        ) : (
          <figure key={`${node.type}-${index}`} className="answer-image-wrap">
            <img src={node.src} alt={node.alt} className="answer-image" />
          </figure>
        ),
      )}
    </div>
  )
}

export const ReviewPanel = ({ dueCards, reviewMap, questions, reviewCard }: ReviewPanelProps) => {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const questionMap = useMemo(() => Object.fromEntries(questions.map((item) => [item.id, item])), [questions])
  const card = dueCards.length > 0 ? dueCards[currentIndex % dueCards.length] : null
  const progress =
    dueCards.length > 0 ? Number((((currentIndex + 1) / dueCards.length) * 100).toFixed(1)) : 0
  const reviewNext = useCallback((rating: ReviewRating) => {
    if (!card) return
    reviewCard(card.id, rating)
    setShowAnswer(false)
    setCurrentIndex((prev) => (prev + 1) % dueCards.length)
  }, [card, dueCards.length, reviewCard])

  useEffect(() => {
    if (!card) return

    const onKeydown = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        event.preventDefault()
        setShowAnswer((prev) => !prev)
      }
      if (!showAnswer) return
      if (event.key === '1') reviewNext('again')
      if (event.key === '2') reviewNext('hard')
      if (event.key === '3') reviewNext('good')
      if (event.key === '4') reviewNext('easy')
    }
    window.addEventListener('keydown', onKeydown)
    return () => window.removeEventListener('keydown', onKeydown)
  }, [showAnswer, card, reviewNext])

  if (!card) {
    return (
      <section className="panel">
        <div className="empty-center">
          <h2>今日复习已清空</h2>
          <p>你可以新增题目，系统会自动生成复习闪卡并安排下次复习时间。</p>
        </div>
      </section>
    )
  }

  const review = reviewMap[card.id]
  const question = questionMap[card.questionId]

  return (
    <section className="panel">
      <div className="review-card">
        <div className="review-head">
          <span>{card.type}</span>
          <strong>
            第 {currentIndex + 1} / {dueCards.length} 张
          </strong>
        </div>
        <div className="progress-line">
          <span style={{ width: `${progress}%` }} />
        </div>
        <h2>{card.front}</h2>
        <p className="review-question-source">{question?.title ?? '未关联题目'}</p>
        {showAnswer ? (
          <div className="answer-box">
            {renderAnswerContent(card.back)}
            <small>
              历史复习：{review?.totalReviews ?? 0} 次 · 上次复习：
              {review?.lastReviewedAt ? formatDateTime(review.lastReviewedAt) : '首次'}
            </small>
          </div>
        ) : (
          <button type="button" onClick={() => setShowAnswer(true)}>
            显示答案
          </button>
        )}
        {showAnswer && (
          <div className="rating-row">
            {ratingLabels.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => reviewNext(item.value)}
              >
                {item.text}
              </button>
            ))}
          </div>
        )}
        <small className="empty-state">快捷键：空格显示答案，1/2/3/4 评分</small>
      </div>
    </section>
  )
}
