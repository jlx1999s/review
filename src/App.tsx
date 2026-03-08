import { useState } from 'react'
import { DashboardPanel } from '@/features/dashboard/DashboardPanel'
import { QuestionBankPanel } from '@/features/question-bank/QuestionBankPanel'
import { QuestionListPanel } from '@/features/question-bank/QuestionListPanel'
import { ReviewPanel } from '@/features/review/ReviewPanel'
import { useInterviewSystem } from '@/hooks/useInterviewSystem'

function App() {
  const [tab, setTab] = useState<'review' | 'question' | 'list' | 'dashboard'>('list')
  const {
    state,
    dueCards,
    stats,
    recentAttempts,
    addQuestion,
    updateQuestion,
    deleteQuestion,
    reviewCard,
    resetState,
    importState,
    exportState,
  } = useInterviewSystem()

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <small>INTERVIEW REVIEW SYSTEM</small>
          <h1>面经题库与闪卡复习系统</h1>
          <p>以题目为中心沉淀知识，用间隔复习巩固记忆。</p>
        </div>
      </header>
      <nav className="tab-row">
        <button type="button" data-active={tab === 'list'} onClick={() => setTab('list')}>
          题库列表
        </button>
        <button type="button" data-active={tab === 'review'} onClick={() => setTab('review')}>
          今日复习
        </button>
        <button type="button" data-active={tab === 'question'} onClick={() => setTab('question')}>
          录入题目
        </button>
        <button type="button" data-active={tab === 'dashboard'} onClick={() => setTab('dashboard')}>
          数据总览
        </button>
      </nav>
      <main>
        {tab === 'review' && (
          <ReviewPanel
            dueCards={dueCards}
            reviewMap={state.reviewMap}
            questions={state.questions}
            reviewCard={reviewCard}
          />
        )}
        {tab === 'question' && (
          <QuestionBankPanel
            addQuestion={addQuestion}
          />
        )}
        {tab === 'list' && (
          <QuestionListPanel
            questions={state.questions}
            updateQuestion={updateQuestion}
            deleteQuestion={deleteQuestion}
          />
        )}
        {tab === 'dashboard' && (
          <DashboardPanel
            stats={stats}
            recentAttempts={recentAttempts}
            questions={state.questions}
            resetState={resetState}
            importState={importState}
            exportState={exportState}
          />
        )}
      </main>
      <div className="status-bar">
        <span>题目 {stats.questionCount}</span>
        <span>闪卡 {stats.cardCount}</span>
        <span>待复习 {stats.dueCount}</span>
      </div>
    </div>
  )
}

export default App
