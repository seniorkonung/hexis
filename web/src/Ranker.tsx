import { useEffect, useRef, useState } from 'react'
import { byRank, db, inCell, isOpen, levelLabel, setCellOrder, type Commitment, type Level } from './db'
import { Label } from './ui'

type Sorting = { sorted: Commitment[]; queue: Commitment[]; lo: number; hi: number; asked: number }

// Вставляет карточки из очереди в упорядоченный список по одной. Место каждой ищется делением пополам;
// вставка в пустой список или в единственное место обходится без вопросов
function settle({ sorted, queue, lo, hi, asked }: Sorting): Sorting {
  while (queue.length > 0 && lo === hi) {
    sorted = [...sorted.slice(0, lo), queue[0], ...sorted.slice(lo)]
    queue = queue.slice(1)
    lo = 0
    hi = sorted.length
  }
  return { sorted, queue, lo, hi, asked }
}

const questions = (places: number) => Math.ceil(Math.log2(places))

// Ищет место новому или переставленному обязательству в его клетке. Закрытое без ответа — остаётся, где было
export function Ranker({ id, onClose }: { id: string; onClose: () => void }) {
  const [cell, setCell] = useState<{ others: Commitment[]; candidate: Commitment } | null>(null)
  useEffect(() => {
    void db.commitments.toArray().then((all) => {
      const candidate = all.find((c) => c.id === id)!
      setCell({ candidate, others: all.filter((c) => isOpen(c) && c.id !== id && inCell(c, candidate)).sort(byRank) })
    })
  }, [id])
  if (!cell) return null
  return <Comparator sorted={cell.others} queue={[cell.candidate]} cell={cell.candidate} onClose={onClose} />
}

// Порядок клетки заново: каждая карточка вставляется в новый список сравнениями
export function CellSorter({ category, level, onClose }: { category: string; level: Level; onClose: () => void }) {
  const [items, setItems] = useState<Commitment[] | null>(null)
  useEffect(() => {
    void db.commitments.toArray().then((all) => setItems(all.filter((c) => isOpen(c) && inCell(c, { category, level })).sort(byRank)))
  }, [category, level])
  if (!items) return null
  return <Comparator sorted={[]} queue={items} cell={{ category, level }} onClose={onClose} />
}

// Две карточки, пользователь выбирает более важную. Порядок записывается, только когда все вопросы заданы
function Comparator({
  sorted,
  queue,
  cell,
  onClose,
}: {
  sorted: Commitment[]
  queue: Commitment[]
  cell: Pick<Commitment, 'category' | 'level'>
  onClose: () => void
}) {
  const [state, setState] = useState(() => settle({ sorted, queue, lo: 0, hi: sorted.length, asked: 0 }))
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  const done = state.queue.length === 0
  useEffect(() => {
    if (done) void setCellOrder(state.sorted.map((c) => c.id)).then(() => close.current())
  }, [done, state.sorted])

  if (done) return null

  const { sorted: list, queue: rest, lo, hi, asked } = state
  const mid = Math.floor((lo + hi) / 2)
  // Оценка: вопросы к текущей карточке и к остальным в очереди
  const total = asked + questions(hi - lo + 1) + rest.slice(1).reduce((sum, _, i) => sum + questions(list.length + i + 2), 0)

  const choose = (candidateWins: boolean) =>
    setState(settle({ ...state, ...(candidateWins ? { hi: mid } : { lo: mid + 1 }), asked: asked + 1 }))

  return (
    <div className="fixed inset-0 z-30 animate-fade overflow-y-auto overscroll-contain bg-paper">
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-end justify-between pb-6">
          <div>
            <Label>
              {cell.category} · {levelLabel(cell.level).toLowerCase()} · {asked + 1} из {total}
            </Label>
            <h1 className="mt-1 font-serif text-[2rem] leading-none">Что важнее?</h1>
          </div>
          <button type="button" onClick={onClose} className="-mr-2 p-2 text-sm text-muted active:opacity-60">
            Отмена
          </button>
        </header>
        <div className="flex flex-1 flex-col gap-4">
          <Option key={`${rest[0].id} ${asked}`} commitment={rest[0]} onClick={() => choose(true)} />
          <Option key={`${list[mid].id} ${asked}`} commitment={list[mid]} onClick={() => choose(false)} />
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
    </button>
  )
}
