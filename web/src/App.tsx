import { useState } from 'react'
import { AddSheet } from './AddSheet'
import { All } from './All'
import { Choose } from './Choose'
import { CommitmentSheet } from './CommitmentSheet'
import { ErrorToast } from './ErrorToast'
import { Ranker } from './Ranker'
import { Today } from './Today'

type Tab = 'today' | 'choose' | 'all'

const tabs: [Tab, string][] = [
  ['today', 'Сегодня'],
  ['choose', 'Выбор'],
  ['all', 'Все'],
]

export default function App() {
  const [tab, setTab] = useState<Tab>('today')
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  // Обязательство, которому ищут место в общем порядке
  const [rankingId, setRankingId] = useState<string | null>(null)

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
      {tab === 'today' ? (
        <Today onAdd={() => setAdding(true)} onChoose={() => setTab('choose')} onEdit={setOpenId} />
      ) : tab === 'choose' ? (
        <Choose onEdit={setOpenId} />
      ) : (
        <All onOpen={setOpenId} />
      )}

      <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-xl items-center justify-between bg-linear-to-t from-paper from-60% to-transparent px-5 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex rounded-full border border-line bg-card p-1 shadow-sm">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-full px-5 py-2.5 text-sm transition-colors ${tab === key ? 'bg-ink text-paper' : 'text-muted'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Новое обязательство"
          onClick={() => setAdding(true)}
          className="grid size-13 place-items-center rounded-full bg-ink text-paper shadow-lg transition active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </nav>

      {adding && (
        <AddSheet
          onAdded={(id) => {
            setAdding(false)
            setRankingId(id)
          }}
          onClose={() => setAdding(false)}
        />
      )}
      {openId && <CommitmentSheet key={openId} id={openId} onRank={() => setRankingId(openId)} onClose={() => setOpenId(null)} />}
      {rankingId && <Ranker key={rankingId} id={rankingId} onClose={() => setRankingId(null)} />}
      <ErrorToast />
    </div>
  )
}
