import { useMemo, useState } from 'react'
import { formatDateTime } from '@/lib/date'
import type { CardType, Flashcard, Question, ReviewState } from '@/types/models'

interface FlashcardsPanelProps {
  cards: Flashcard[]
  questions: Question[]
  reviewMap: Record<string, ReviewState>
  addCard: (payload: { questionId: string; front: string; back: string; type: CardType }) => void
}

const emptyCard = {
  questionId: '',
  front: '',
  back: '',
  type: '追问卡' as CardType,
}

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
      alt: match[1].trim() || '闪卡答案图片',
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

export const FlashcardsPanel = ({ cards, questions, reviewMap, addCard }: FlashcardsPanelProps) => {
  const [form, setForm] = useState(emptyCard)
  const questionMap = useMemo(() => Object.fromEntries(questions.map((item) => [item.id, item])), [questions])

  return (
    <section className="panel two-col">
      <div className="panel-card">
        <h2>手动创建闪卡</h2>
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault()
            if (!form.questionId || !form.front.trim() || !form.back.trim()) return
            addCard({
              questionId: form.questionId,
              front: form.front.trim(),
              back: form.back.trim(),
              type: form.type,
            })
            setForm(emptyCard)
          }}
        >
          <select
            value={form.questionId}
            onChange={(event) => setForm((prev) => ({ ...prev, questionId: event.target.value }))}
          >
            <option value="">选择关联题目</option>
            {questions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
          <select
            value={form.type}
            onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value as CardType }))}
          >
            <option value="概念卡">概念卡</option>
            <option value="追问卡">追问卡</option>
            <option value="易错卡">易错卡</option>
          </select>
          <textarea
            placeholder="正面：你想提问什么？"
            value={form.front}
            onChange={(event) => setForm((prev) => ({ ...prev, front: event.target.value }))}
          />
          <textarea
            placeholder="背面：标准回答 / 关键提示"
            value={form.back}
            onChange={(event) => setForm((prev) => ({ ...prev, back: event.target.value }))}
          />
          <button type="submit">创建闪卡</button>
        </form>
      </div>
      <div className="panel-card">
        <h2>闪卡总览</h2>
        <div className="list-wrap">
          {cards.map((card) => {
            const review = reviewMap[card.id]
            const question = questionMap[card.questionId]
            return (
              <article key={card.id} className="flashcard-item">
                <span>{card.type}</span>
                <h3>{card.front}</h3>
                {renderAnswerContent(card.back)}
                <small>关联题：{question?.title ?? '已删除题目'}</small>
                <small>
                  下次复习：{review ? formatDateTime(review.dueAt) : '立即复习'} · 创建于{' '}
                  {formatDateTime(card.createdAt)}
                </small>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
