import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Deadline } from './Deck'
import { formatDay, today } from './days'
import { allTags, byRank, db, isDeferred, isInToday, isOpen, type Commitment } from './db'
import { TagChip, TagStrip } from './Tags'
import { Segmented } from './ui'

type View = 'open' | 'closed'

// Общий порядок важности и история выполненных
export function All({ onOpen }: { onOpen: (id: string) => void }) {
  const all = useLiveQuery(() => db.commitments.toArray())
  const [view, setView] = useState<View>('open')
  const [tag, setTag] = useState<string | null>(null)
  const day = today()

  if (!all) return null

  const open = all.filter(isOpen).sort(byRank)
  const closed = all.filter((c) => !isOpen(c)).sort((a, b) => b.closedAt! - a.closedAt!)
  // Номер — место в общем порядке, и под фильтром тоже
  const numbers = new Map(open.map((c, i) => [c.id, i + 1]))
  const tags = allTags(all)
  const selected = tag !== null && tags.includes(tag) ? tag : null
  const shown = (view === 'open' ? open : closed).filter((c) => selected === null || c.tags.includes(selected))

  return (
    <>
      <header className="pb-5">
        <h1 className="font-serif text-[2rem] leading-none">Обязательства</h1>
      </header>

      <Segmented
        value={view}
        onChange={setView}
        options={[
          ['open', <Tab key="o" label="Порядок" count={open.length} />],
          ['closed', <Tab key="c" label="Выполненные" count={closed.length} />],
        ]}
      />

      {view === 'open' && tags.length > 0 && (
        <div className="mt-4">
          <TagStrip>
            <TagChip on={selected === null} onClick={() => setTag(null)}>
              Все
            </TagChip>
            {tags.map((t) => (
              <TagChip key={t} on={selected === t} onClick={() => setTag(selected === t ? null : t)}>
                {t}
              </TagChip>
            ))}
          </TagStrip>
        </div>
      )}

      {shown.length === 0 ? (
        <p className="mx-auto mt-16 max-w-72 text-center text-muted">
          {view === 'closed' ? 'Выполненных пока нет.' : selected !== null ? `С тегом «${selected}» обязательств нет.` : 'Обязательств пока нет.'}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {shown.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onOpen(c.id)} className="flex w-full gap-4 py-4 text-left active:opacity-60">
                {view === 'open' && (
                  <span className="w-6 shrink-0 pt-0.5 text-right font-serif text-sm text-muted tabular-nums">{numbers.get(c.id)}</span>
                )}
                <div className="min-w-0 flex-1">
                  <p className={`line-clamp-3 font-serif text-[17px] leading-snug whitespace-pre-wrap ${isDeferred(c, day) ? 'text-muted' : ''}`}>
                    {c.title}
                  </p>
                  <Meta commitment={c} day={day} />
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function Meta({ commitment: c, day }: { commitment: Commitment; day: string }) {
  const doneSteps = c.steps.filter((s) => s.done).length
  const parts = [
    !isOpen(c) && `выполнено ${new Date(c.closedAt!).toLocaleDateString('ru', { day: 'numeric', month: 'long' })}`,
    isOpen(c) && isInToday(c, day) && 'в сегодня',
    isOpen(c) &&
      isDeferred(c, day) &&
      (c.deferral!.until ? `отложено до ${formatDay(c.deferral!.until, { day: 'numeric', month: 'short' })}` : 'отложено'),
    c.steps.length > 0 && `шаги ${doneSteps}/${c.steps.length}`,
    ...c.tags,
  ].filter(Boolean)
  if (parts.length === 0 && !(isOpen(c) && c.deadline)) return null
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
