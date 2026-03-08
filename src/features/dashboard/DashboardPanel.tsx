import { useRef } from 'react'
import { formatDateTime } from '@/lib/date'
import type { AppState, Attempt, Question } from '@/types/models'

type DashboardStats = {
  questionCount: number
  cardCount: number
  dueCount: number
  reviewedToday: number
  masteredCount: number
  completionRate: number
  avgConfidence: number
  topTags: Array<[string, number]>
}

interface DashboardPanelProps {
  stats: DashboardStats
  recentAttempts: Attempt[]
  questions: Question[]
  exportState: () => string
  importState: (payload: AppState) => void
  resetState: () => void
}

export const DashboardPanel = ({
  stats,
  recentAttempts,
  questions,
  exportState,
  importState,
  resetState,
}: DashboardPanelProps) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const questionMap = Object.fromEntries(questions.map((item) => [item.id, item]))

  return (
    <section className="panel">
      <div className="panel-header">
        <h2>学习驾驶舱</h2>
        <p>先看复习，再补新题，持续滚动迭代。</p>
      </div>
      <div className="metrics-grid">
        <article className="metric-card">
          <span>题库总量</span>
          <strong>{stats.questionCount}</strong>
        </article>
        <article className="metric-card">
          <span>闪卡数量</span>
          <strong>{stats.cardCount}</strong>
        </article>
        <article className="metric-card">
          <span>待复习</span>
          <strong>{stats.dueCount}</strong>
        </article>
        <article className="metric-card">
          <span>今日已复习</span>
          <strong>{stats.reviewedToday}</strong>
        </article>
        <article className="metric-card">
          <span>已掌握</span>
          <strong>{stats.masteredCount}</strong>
        </article>
        <article className="metric-card">
          <span>今日完成率</span>
          <strong>{stats.completionRate}%</strong>
        </article>
        <article className="metric-card">
          <span>平均自信分</span>
          <strong>{stats.avgConfidence}</strong>
        </article>
      </div>
      <div className="topic-wrap">
        <h3>高频主题</h3>
        <div className="tag-cluster">
          {stats.topTags.length > 0 ? (
            stats.topTags.map(([tag, count]) => (
              <span className="tag-pill" key={tag}>
                {tag} · {count}
              </span>
            ))
          ) : (
            <span className="empty-state">还没有主题数据，先录入几道题吧。</span>
          )}
        </div>
      </div>
      <div className="dashboard-grid">
        <article className="panel-card">
          <h3>最近作答记录</h3>
          <div className="list-wrap compact">
            {recentAttempts.length > 0 ? (
              recentAttempts.map((attempt) => (
                <div key={attempt.id} className="compact-item">
                  <strong>{questionMap[attempt.questionId]?.title ?? '未知题目'}</strong>
                  <span>
                    自信分 {attempt.confidence} · {formatDateTime(attempt.createdAt)}
                  </span>
                  <p>{attempt.notes || '未填写复盘备注'}</p>
                </div>
              ))
            ) : (
              <span className="empty-state">你还没有作答记录，建议在题库页先练 2-3 题。</span>
            )}
          </div>
        </article>
        <article className="panel-card">
          <h3>数据管理</h3>
          <div className="form-grid">
            <button
              type="button"
              onClick={() => {
                const blob = new Blob([exportState()], { type: 'application/json' })
                const url = URL.createObjectURL(blob)
                const anchor = document.createElement('a')
                anchor.href = url
                anchor.download = `interview-review-${new Date().toISOString().slice(0, 10)}.json`
                anchor.click()
                URL.revokeObjectURL(url)
              }}
            >
              导出学习数据
            </button>
            <button type="button" onClick={() => fileInputRef.current?.click()}>
              导入学习数据
            </button>
            <button type="button" onClick={resetState}>
              重置为示例数据
            </button>
            <input
              ref={fileInputRef}
              type="file"
              style={{ display: 'none' }}
              accept="application/json"
              onChange={async (event) => {
                const file = event.target.files?.[0]
                if (!file) return
                const text = await file.text()
                try {
                  const payload = JSON.parse(text) as AppState
                  if (!Array.isArray(payload.questions) || !Array.isArray(payload.flashcards)) return
                  importState(payload)
                } catch {
                  return
                } finally {
                  event.target.value = ''
                }
              }}
            />
            <small className="empty-state">建议每周导出一次，防止本地缓存丢失。</small>
          </div>
        </article>
      </div>
    </section>
  )
}
