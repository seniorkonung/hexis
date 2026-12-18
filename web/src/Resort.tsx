import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Unlocks } from './Deck'
import { today } from './days'
import { db, globalOrder, LEVELS, updateCommitment, waitingFor } from './db'
import { DeckStep, Label } from './ui'

// Пересортировка: проход по всем открытым обязательствам, каждому — уровень одним касанием.
// Порядок обхода замораживается в начале: перешедшее в другой уровень не прыгает по стопке
export function Resort({ onClose }: { onClose: () => void }) {
  const all = useLiveQuery(() => db.commitments.toArray())
  const [ids, setIds] = useState<string[] | null>(null)
  const [index, setIndex] = useState(0)

  if (!all) return null
  if (ids === null) {
    setIds(globalOrder(all).map((c) => c.id))
    return null
  }

  const current = all.find((c) => c.id === ids[index])
  const next = () => (index + 1 < ids.length ? setIndex(index + 1) : onClose())

  return (
    <div className="fixed inset-0 z-30 animate-fade overflow-y-auto overscroll-contain bg-paper">
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-end justify-between pb-6">
          <div>
            <Label>Пересортировка</Label>
            <h1 className="mt-1 font-serif text-[2rem] leading-none">Насколько важно?</h1>
          </div>
          <button type="button" onClick={onClose} className="-mr-2 p-2 text-sm text-muted active:opacity-60">
            Готово
          </button>
        </header>

        <div className="-mr-2 flex items-center justify-end text-sm text-muted tabular-nums">
          <DeckStep direction="prev" disabled={index === 0} onClick={() => setIndex(index - 1)} />
          <span>
            {index + 1} <span className="text-line">/</span> {ids.length}
          </span>
          <DeckStep direction="next" disabled={index === ids.length - 1} onClick={() => setIndex(index + 1)} />
        </div>

        {current ? (
          <>
            <div
              key={current.id}
              className="mt-2 flex flex-1 animate-rise flex-col rounded-[28px] border border-line bg-card p-7 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.12)]"
            >
              <Label>{current.category}</Label>
              <p className="flex flex-1 items-center py-6 font-serif text-[1.6rem] leading-[1.3] text-balance whitespace-pre-wrap">{current.title}</p>
              <Unlocks commitment={current} unlocks={waitingFor(all, current.id, today())} />
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2">
              {LEVELS.map(([level, label]) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => void updateCommitment(current.id, { level }).then(next)}
                  className={`rounded-2xl border py-4 text-[15px] transition active:scale-[0.97] ${
                    current.level === level ? 'border-ink bg-ink text-paper' : 'border-line bg-card'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        ) : (
          // Обязательство удалили или закрыли, пока шёл обход
          <p className="mt-16 text-center text-muted">Этого обязательства уже нет.</p>
        )}
      </div>
    </div>
  )
}
