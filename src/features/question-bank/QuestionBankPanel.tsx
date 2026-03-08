import { useState } from 'react'
import type { ClipboardEvent } from 'react'

interface QuestionBankPanelProps {
  addQuestion: (payload: {
    prompt: string
    answer: string
  }) => void
}

const emptyForm = {
  prompt: '',
  answer: '',
}

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error('failed_to_read_image'))
    reader.readAsDataURL(file)
  })

export const QuestionBankPanel = ({ addQuestion }: QuestionBankPanelProps) => {
  const [form, setForm] = useState(emptyForm)

  const handleAnswerPaste = async (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(event.clipboardData.items)
    const imageFiles = items
      .filter((item) => item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null)
    if (imageFiles.length === 0) return
    event.preventDefault()
    const start = event.currentTarget.selectionStart ?? form.answer.length
    const end = event.currentTarget.selectionEnd ?? start
    const encoded = await Promise.all(imageFiles.map((file) => fileToDataUrl(file)))
    const imageText = encoded
      .filter((item) => item.length > 0)
      .map((item, index) => `![粘贴图片${imageFiles.length > 1 ? `-${index + 1}` : ''}](${item})`)
      .join('\n')
    if (!imageText) return
    setForm((prev) => {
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
    <section className="panel">
      <div className="panel-card">
        <h2>新增面试题</h2>
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault()
            if (!form.prompt.trim() || !form.answer.trim()) return
            addQuestion({
              prompt: form.prompt.trim(),
              answer: form.answer.trim(),
            })
            setForm(emptyForm)
          }}
        >
          <textarea
            placeholder="题目"
            value={form.prompt}
            onChange={(event) => setForm((prev) => ({ ...prev, prompt: event.target.value }))}
          />
          <textarea
            placeholder="答案"
            value={form.answer}
            onChange={(event) => setForm((prev) => ({ ...prev, answer: event.target.value }))}
            onPaste={handleAnswerPaste}
          />
          <small className="answer-input-tip">支持直接粘贴截图，系统会自动插入到答案中。</small>
          <button type="submit">保存并自动归档</button>
        </form>
        <small className="empty-state">保存后会自动生成复习闪卡并归档到题库。</small>
      </div>
    </section>
  )
}
