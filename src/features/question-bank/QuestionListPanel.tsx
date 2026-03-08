import { useEffect, useMemo, useRef, useState } from 'react'
import type { ClipboardEvent } from 'react'
import { formatDateTime } from '@/lib/date'
import type { Question } from '@/types/models'

interface QuestionListPanelProps {
  questions: Question[]
  updateQuestion: (payload: { id: string; prompt: string; answer: string }) => void
  deleteQuestion: (id: string) => void
}

const imagePattern = /!\[([^\]]*)\]\(([^)]+)\)/g

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error('failed_to_read_image'))
    reader.readAsDataURL(file)
  })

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
      alt: match[1].trim() || '题目答案图片',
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

export const QuestionListPanel = ({ questions, updateQuestion, deleteQuestion }: QuestionListPanelProps) => {
  const [keyword, setKeyword] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({ prompt: '', answer: '' })
  const listRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => {
    if (!keyword.trim()) return questions
    const token = keyword.trim().toLowerCase()
    return questions.filter((item) => {
      return (
        item.title.toLowerCase().includes(token) ||
        item.prompt.toLowerCase().includes(token) ||
        item.answer.toLowerCase().includes(token)
      )
    })
  }, [keyword, questions])

  const effectiveSelectedId = useMemo(() => {
    if (selectedId && questions.some((item) => item.id === selectedId)) return selectedId
    return questions[0]?.id ?? null
  }, [questions, selectedId])

  const selectedQuestion = useMemo(
    () => questions.find((q) => q.id === effectiveSelectedId),
    [effectiveSelectedId, questions]
  )
  const isEditing = editingId !== null && editingId === effectiveSelectedId

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return
      }

      if (filtered.length === 0) return

      const currentIndex = effectiveSelectedId
        ? filtered.findIndex((q) => q.id === effectiveSelectedId)
        : -1

      let nextIndex = currentIndex

      switch (e.key) {
        case 'ArrowUp':
        case 'ArrowLeft':
          e.preventDefault()
          nextIndex = currentIndex > 0 ? currentIndex - 1 : filtered.length - 1
          break
        case 'ArrowDown':
        case 'ArrowRight':
          e.preventDefault()
          nextIndex = currentIndex < filtered.length - 1 ? currentIndex + 1 : 0
          break
        default:
          return
      }

      if (nextIndex !== currentIndex) {
        const nextId = filtered[nextIndex].id
        setSelectedId(nextId)
        setEditingId(null)
        
        const element = document.getElementById(`question-item-${nextId}`)
        if (element) {
          element.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [effectiveSelectedId, filtered])

  const startEditing = () => {
    if (!selectedQuestion) return
    setEditForm({
      prompt: selectedQuestion.prompt,
      answer: selectedQuestion.answer,
    })
    setEditingId(selectedQuestion.id)
  }

  const saveEditing = () => {
    if (!selectedQuestion) return
    const prompt = editForm.prompt.trim()
    const answer = editForm.answer.trim()
    if (!prompt || !answer) return
    updateQuestion({
      id: selectedQuestion.id,
      prompt,
      answer,
    })
    setEditingId(null)
  }

  const cancelEditing = () => {
    setEditingId(null)
  }

  const removeQuestion = () => {
    if (!selectedQuestion) return
    const confirmed = window.confirm('确认删除该题目吗？相关闪卡和复习记录会一并删除。')
    if (!confirmed) return
    deleteQuestion(selectedQuestion.id)
    setSelectedId(selectedQuestion.id)
    setEditingId(null)
  }

  const handleEditAnswerPaste = async (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(event.clipboardData.items)
    const imageFiles = items
      .filter((item) => item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null)
    if (imageFiles.length === 0) return
    event.preventDefault()
    const start = event.currentTarget.selectionStart ?? editForm.answer.length
    const end = event.currentTarget.selectionEnd ?? start
    const encoded = await Promise.all(imageFiles.map((file) => fileToDataUrl(file)))
    const imageText = encoded
      .filter((item) => item.length > 0)
      .map((item, index) => `![粘贴图片${imageFiles.length > 1 ? `-${index + 1}` : ''}](${item})`)
      .join('\n')
    if (!imageText) return
    setEditForm((prev) => {
      const prefix = prev.answer.slice(0, start)
      const suffix = prev.answer.slice(end)
      const withLeadingBreak = prefix.length > 0 && !prefix.endsWith('\n') ? '\n' : ''
      const withTrailingBreak = suffix.length > 0 && !suffix.startsWith('\n') ? '\n' : ''
      return {
        ...prev,
        answer: `${prefix}${withLeadingBreak}${imageText}${withTrailingBreak}${suffix}`,
      }
    })
  }

  return (
    <section className="panel two-col">
      <div className="panel-sidebar">
        <div className="sidebar-header">
          <h2>题库列表</h2>
          <input
            placeholder="搜索..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
        <div className="question-list-sidebar" ref={listRef}>
          {filtered.length > 0 ? (
            filtered.map((item) => (
              <article
                key={item.id}
                id={`question-item-${item.id}`}
                className={`question-item-sidebar ${effectiveSelectedId === item.id ? 'active' : ''}`}
                onClick={() => {
                  setSelectedId(item.id)
                  setEditingId(null)
                }}
              >
                <h3>{item.title}</h3>
                <small>{formatDateTime(item.archivedAt ?? item.createdAt)}</small>
              </article>
            ))
          ) : (
            <div className="empty-state">无匹配题目</div>
          )}
        </div>
      </div>

      <div className="panel-content">
        {selectedQuestion ? (
          <div className="question-detail">
            <div className="detail-header">
              <h2>{selectedQuestion.title}</h2>
              <div className="detail-actions">
                {isEditing ? (
                  <>
                    <button type="button" onClick={saveEditing}>
                      保存
                    </button>
                    <button type="button" className="action-btn-muted" onClick={cancelEditing}>
                      取消
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={startEditing}>
                      修改
                    </button>
                    <button type="button" className="action-btn-muted" onClick={removeQuestion}>
                      删除
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="detail-section">
              <h3>题目描述</h3>
              {isEditing ? (
                <textarea
                  className="edit-textarea"
                  value={editForm.prompt}
                  onChange={(event) => setEditForm((prev) => ({ ...prev, prompt: event.target.value }))}
                />
              ) : (
                <p className="prompt-text">{selectedQuestion.prompt}</p>
              )}
            </div>

            <div className="detail-section">
              <h3>标准答案 / 关键点</h3>
              {isEditing ? (
                <>
                  <textarea
                    className="edit-textarea"
                    value={editForm.answer}
                    onChange={(event) => setEditForm((prev) => ({ ...prev, answer: event.target.value }))}
                    onPaste={handleEditAnswerPaste}
                  />
                  <small className="answer-input-tip">支持直接粘贴截图，系统会自动插入到答案中。</small>
                </>
              ) : (
                <div className="answer-text">
                  {renderAnswerContent(selectedQuestion.answer)}
                </div>
              )}
            </div>

            <div className="detail-footer">
              <small>创建时间：{formatDateTime(selectedQuestion.createdAt)}</small>
              {selectedQuestion.archivedAt && (
                <small>归档时间：{formatDateTime(selectedQuestion.archivedAt)}</small>
              )}
            </div>
          </div>
        ) : (
          <div className="empty-center">
            <h2>选择左侧题目查看详情</h2>
            <p>点击列表中的题目，此处将显示完整的题目描述与答案解析。</p>
          </div>
        )}
      </div>
    </section>
  )
}
