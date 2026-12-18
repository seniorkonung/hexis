import { useEffect, useRef, useState } from 'react'
import { byRank, db, isOpen, place, type Commitment } from './db'
import { Label } from './ui'

// Место в общем порядке ищется делением пополам: две карточки, пользователь выбирает более важную.
// Закрытая без ответа — обязательство остаётся, где было
export function Ranker({ id, onClose }: { id: string; onClose: () => void }) {
  // Порядок замораживается на время сравнений
  const [state, setState] = useState<{ candidate: Commitment; others: Commitment[]; lo: number; hi: number; asked: number } | null>(null)

  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  const settle = (others: Commitment[], index: number) => void place(id, others[index]?.id ?? null).then(() => close.current())

  useEffect(() => {
    void db.commitments.toArray().then((all) => {
      const others = all.filter((c) => isOpen(c) && c.id !== id).sort(byRank)
      // Сравнивать не с чем — место единственное
      if (others.length === 0) void place(id, null).then(() => close.current())
      else setState({ candidate: all.find((c) => c.id === id)!, others, lo: 0, hi: others.length, asked: 0 })
    })
  }, [id])

  if (!state) return null

  const { candidate, others, lo, hi, asked } = state
  const mid = Math.floor((lo + hi) / 2)
  const pivot = others[mid]
  // Сколько ещё вопросов: столько раз осталось поделить пополам
  const total = asked + Math.ceil(Math.log2(hi - lo + 1))

  const choose = (candidateWins: boolean) => {
    const next = candidateWins ? { lo, hi: mid } : { lo: mid + 1, hi }
    if (next.lo === next.hi) settle(others, next.lo)
    else setState({ ...state, ...next, asked: asked + 1 })
  }

  return (
    <div className="fixed inset-0 z-30 animate-fade overflow-y-auto overscroll-contain bg-paper">
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-end justify-between pb-6">
          <div>
            <Label>
              Сравнение {asked + 1} из {total}
            </Label>
            <h1 className="mt-1 font-serif text-[2rem] leading-none">Что важнее?</h1>
          </div>
          <button type="button" onClick={onClose} className="-mr-2 p-2 text-sm text-muted active:opacity-60">
            Отмена
          </button>
        </header>
        <div className="flex flex-1 flex-col gap-4">
          <Option key={candidate.id} commitment={candidate} onClick={() => choose(true)} />
          <Option key={pivot.id} commitment={pivot} onClick={() => choose(false)} />
        </div>
      </div>
    </div>
  )
}

function Option({ commitment: c, onClick }: { commitment: Commitment; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-1 animate-rise flex-col rounded-[28px] border border-line bg-card p-7 text-left shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.12)] transition active:scale-[0.98]"
    >
      <span className="flex flex-1 items-center font-serif text-[1.4rem] leading-[1.3] text-balance whitespace-pre-wrap">{c.title}</span>
      {c.tags.length > 0 && <span className="mt-4 text-sm text-muted">{c.tags.join(' · ')}</span>}
    </button>
  )
}
