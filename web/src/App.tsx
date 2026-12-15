import { useState } from 'react'
import { AddSheet } from './AddSheet'
import { Codex } from './Codex'
import { EntrySheet } from './EntrySheet'
import { ErrorToast } from './ErrorToast'
import { Today } from './Today'

type Tab = 'today' | 'codex'

const tabs: [Tab, string][] = [
  ['today', 'Сегодня'],
  ['codex', 'Кодекс'],
]

export default function App() {
  const [tab, setTab] = useState<Tab>('today')
  const [adding, setAdding] = useState(false)
  // Открытая запись; из повторения она открывается сразу на редактирование
  const [open, setOpen] = useState<{ id: string; editing: boolean } | null>(null)

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
      {tab === 'today' ? (
        <Today onAdd={() => setAdding(true)} onEdit={(id) => setOpen({ id, editing: true })} />
      ) : (
        <Codex onOpen={(id) => setOpen({ id, editing: false })} />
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
          aria-label="Новая запись"
          onClick={() => setAdding(true)}
          className="grid size-13 place-items-center rounded-full bg-ink text-paper shadow-lg transition active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </nav>

      {adding && <AddSheet onClose={() => setAdding(false)} />}
      {open && <EntrySheet key={open.id} id={open.id} initialEditing={open.editing} onClose={() => setOpen(null)} />}
      <ErrorToast />
    </div>
  )
}
