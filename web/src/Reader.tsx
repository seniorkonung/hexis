import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Card } from './Card'
import { db, type Entry } from './db'
import { principleNumbers } from './schedule'
import { useHorizontalSwipe, type SwipeDirection } from './swipe'
import { Step } from './ui'

// Чтение кодекса карточками без оценок: листается свайпом по списку, открытому в «Кодексе»
export function Reader({
  list,
  startId,
  onEdit,
  onClose,
}: {
  list: Entry[]
  startId: string
  onEdit: (id: string) => void
  onClose: () => void
}) {
  const entries = useLiveQuery(() => db.entries.toArray())
  const lessons = useLiveQuery(() => db.lessons.toArray())
  const [id, setId] = useState(startId)
  const [flippedId, setFlippedId] = useState<string | null>(null)
  const [deck, setDeck] = useState<HTMLDivElement | null>(null)

  const index = list.findIndex((e) => e.id === id)
  const go = (direction: SwipeDirection) => {
    const next = list[index + (direction === 'next' ? 1 : -1)]
    if (!next) return false
    setId(next.id)
    return true
  }
  useHorizontalSwipe(deck, go)

  // Запись удалили из панели правки — читать больше нечего
  useEffect(() => {
    if (index < 0) onClose()
  }, [index, onClose])

  const entry = list.at(index)
  if (!entries || !lessons || !entry) return null
  const flipped = flippedId === entry.id

  return (
    <div data-scroller className="fixed inset-0 z-15 animate-fade overflow-y-auto overscroll-contain bg-paper">
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-center justify-between pb-5">
          <button type="button" onClick={onClose} className="-ml-2 flex items-center gap-1 p-2 text-sm text-muted active:opacity-60">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
            Кодекс
          </button>
          <div className="-mr-2 flex items-center text-sm text-muted tabular-nums">
            <Step direction="prev" disabled={index === 0} onClick={() => go('prev')} />
            <span>
              {index + 1} <span className="text-line">/</span> {list.length}
            </span>
            <Step direction="next" disabled={index === list.length - 1} onClick={() => go('next')} />
          </div>
        </header>
        <div ref={setDeck} className="flex flex-1 touch-pan-y flex-col">
          <Card
            key={entry.id}
            entry={entry}
            number={principleNumbers(entries).get(entry.id)}
            lessons={lessons.filter((l) => l.entryId === entry.id).sort((a, b) => a.createdAt - b.createdAt)}
            flipped={flipped}
            onFlip={() => setFlippedId(flipped ? null : entry.id)}
            onEdit={() => onEdit(entry.id)}
          />
        </div>
      </div>
    </div>
  )
}
