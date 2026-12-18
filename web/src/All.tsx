import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { CategoryFilter } from './Categories'
import { Deadline } from './Deck'
import { formatDay, today } from './days'
import { allCategories, db, globalOrder, isDeferred, isInToday, isOpen, isWaiting, LEVELS, type Commitment, type Level } from './db'
import { CellSorter } from './Ranker'
import { Resort } from './Resort'
import { Label, Segmented, TextButton } from './ui'

type View = 'open' | 'closed'

// Общий порядок важности по уровням и история выполненных
export function All({ onOpen }: { onOpen: (id: string) => void }) {
  const all = useLiveQuery(() => db.commitments.toArray())
  const [view, setView] = useState<View>('open')
  const [category, setCategory] = useState<string | null>(null)
  const [resorting, setResorting] = useState(false)
  const [sortingLevel, setSortingLevel] = useState<Level | null>(null)
  const day = today()

  if (!all) return null

  const open = globalOrder(all)
  const closed = all.filter((c) => !isOpen(c)).sort((a, b) => b.closedAt! - a.closedAt!)
  // Номер — место в общем порядке, и под фильтром тоже
  const numbers = new Map(open.map((c, i) => [c.id, i + 1]))
  const categories = allCategories(all)
  const selected = category !== null && categories.includes(category) ? category : null
  const ofCategory = (list: Commitment[]) => list.filter((c) => selected === null || c.category === selected)

  return (
    <>
      <header className="flex items-end justify-between pb-5">
        <h1 className="font-serif text-[2rem] leading-none">Все</h1>
        {open.length > 0 && <TextButton onClick={() => setResorting(true)}>Пересортировать</TextButton>}
      </header>

      <Segmented
        value={view}
        onChange={setView}
        options={[
          ['open', <Tab key="o" label="Порядок" count={open.length} />],
          ['closed', <Tab key="c" label="Выполненные" count={closed.length} />],
        ]}
      />

      {view === 'open' && categories.length > 1 && (
        <div className="mt-4">
          <CategoryFilter categories={categories} value={selected} onChange={setCategory} />
        </div>
      )}

      {view === 'closed' ? (
        closed.length === 0 ? (
          <p className="mx-auto mt-16 max-w-72 text-center text-muted">Выполненных пока нет.</p>
        ) : (
          <Rows list={closed} all={all} numbers={null} day={day} onOpen={onOpen} />
        )
      ) : open.length === 0 ? (
        <p className="mx-auto mt-16 max-w-72 text-center text-muted">Обязательств пока нет.</p>
      ) : (
        LEVELS.map(([level, label]) => {
          const list = ofCategory(open.filter((c) => c.level === level))
          if (list.length === 0) return null
          return (
            <section key={level} className="mt-6">
              <div className="flex items-center justify-between">
                <Label className={level === 'burning' ? 'text-ember!' : ''}>{label}</Label>
                {/* Сравнениями сортируется только клетка — одна категория одного уровня */}
                {selected !== null && list.length > 1 && (
                  <TextButton className="-my-2" onClick={() => setSortingLevel(level)}>
                    Уточнить порядок
                  </TextButton>
                )}
              </div>
              <Rows list={list} all={all} numbers={numbers} day={day} onOpen={onOpen} />
            </section>
          )
        })
      )}

      {resorting && <Resort onClose={() => setResorting(false)} />}
      {sortingLevel && selected && <CellSorter category={selected} level={sortingLevel} onClose={() => setSortingLevel(null)} />}
    </>
  )
}

function Rows({ list, all, numbers, day, onOpen }: { list: Commitment[]; all: Commitment[]; numbers: Map<string, number> | null; day: string; onOpen: (id: string) => void }) {
  return (
    <ul className="mt-1 divide-y divide-line">
      {list.map((c) => (
        <li key={c.id}>
          <button type="button" onClick={() => onOpen(c.id)} className="flex w-full gap-4 py-4 text-left active:opacity-60">
            {numbers && <span className="w-6 shrink-0 pt-0.5 text-right font-serif text-sm text-muted tabular-nums">{numbers.get(c.id)}</span>}
            <div className="min-w-0 flex-1">
              <p className={`line-clamp-3 font-serif text-[17px] leading-snug whitespace-pre-wrap ${isDeferred(c, day) ? 'text-muted' : ''}`}>{c.title}</p>
              <Meta commitment={c} all={all} day={day} />
            </div>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Meta({ commitment: c, all, day }: { commitment: Commitment; all: Commitment[]; day: string }) {
  const doneSteps = c.steps.filter((s) => s.done).length
  const parts = [
    !isOpen(c) && `выполнено ${new Date(c.closedAt!).toLocaleDateString('ru', { day: 'numeric', month: 'long' })}`,
    isOpen(c) && isInToday(c, day) && 'в сегодня',
    isOpen(c) &&
      isDeferred(c, day) &&
      (isWaiting(c)
        ? `ждёт «${all.find((b) => b.id === c.deferral!.blockerId)?.title}»`
        : c.deferral!.until
          ? `отложено до ${formatDay(c.deferral!.until, { day: 'numeric', month: 'short' })}` : 'отложено'),
    c.steps.length > 0 && `шаги ${doneSteps}/${c.steps.length}`,
    c.category,
  ].filter(Boolean)
  return (
    <p className="mt-1.5 flex justify-between gap-3 text-[13px] text-muted">
      <span>{parts.join(' · ')}</span>
      {isOpen(c) && <Deadline commitment={c} day={day} />}
    </p>
  )
}

function Tab({ label, count }: { label: string; count: number }) {
  return (
    <>
      {label} <span className="text-muted tabular-nums">{count}</span>
    </>
  )
}
