import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { Card } from './Card'
import { addDays, formatDay, today } from './days'
import { allTags, db, rate, setTagEnabled, type Entry, type Lesson, type Mark, type MemoryMark, type Rating } from './db'
import { pluralRu } from './plural'
import { isDue, passesTagFilter, principleNumbers, reviewOrder } from './schedule'
import { TagChip, TagStrip } from './Tags'
import { useHorizontalSwipe, type SwipeDirection } from './swipe'
import { Label, PrimaryButton, Step } from './ui'
import { ViolationSheet } from './ViolationSheet'

const memoryMarks: [MemoryMark, string][] = [
  ['forgot', 'подзабыл'],
  ['remember', 'помню'],
]

const HEXAGON = 'M12 2.5l8.25 4.75v9.5L12 21.5l-8.25-4.75v-9.5z'

// Шкала пользы шестиугольниками: пустой, наполовину и целиком закрашенный
const ratings: { rating: Exclude<Rating, 'violated'>; label: string; caption: string; fill: string | null }[] = [
  { rating: 'idle', label: 'Не понадобилось', caption: 'нет', fill: null },
  { rating: 'useful', label: 'Пригодилось', caption: 'да', fill: 'M3.75 12v4.75L12 21.5l8.25-4.75V12z' },
  { rating: 'vital', label: 'Очень нужно', caption: 'очень', fill: HEXAGON },
]

export function Today({ onAdd, onEdit }: { onAdd: () => void; onEdit: (id: string) => void }) {
  const entries = useLiveQuery(() => db.entries.toArray())
  const lessons = useLiveQuery(() => db.lessons.toArray())
  const marks = useLiveQuery(() => db.marks.toArray())
  const disabledTags = useLiveQuery(() => db.settings.get('disabledTags').then((s) => s?.value ?? []))
  const [flippedId, setFlippedId] = useState<string | null>(null)
  // Необязательная отметка памяти к текущей карточке; применяется вместе с оценкой пользы
  const [memoryMark, setMemoryMark] = useState<{ id: string; mark: MemoryMark } | null>(null)
  const [violation, setViolation] = useState<{ entry: Entry; replaced?: Mark } | null>(null)
  // Пройденная сегодня карточка, к которой вернулись; null — первая непройденная
  const [backId, setBackId] = useState<string | null>(null)
  // Пропущенные без оценки уходят в конец очереди и ждут там
  const [skipped, setSkipped] = useState<string[]>([])
  const [deck, setDeck] = useState<HTMLDivElement | null>(null)

  const day = today()
  const lastMark = new Map<string, Mark>()
  for (const m of [...(marks ?? [])].sort((a, b) => a.at - b.at)) lastMark.set(m.entryId, m)
  // Пройденные сегодня — в том порядке, в каком их оценивали
  const rated = (entries ?? [])
    .filter((e) => e.lastRated === day && lastMark.has(e.id))
    .sort((a, b) => lastMark.get(a.id)!.at - lastMark.get(b.id)!.at)
  const due = (entries ?? []).filter((e) => isDue(e, day))
  const visible = due.filter((e) => passesTagFilter(e, disabledTags ?? [])).sort(reviewOrder)
  const queue = [
    ...visible.filter((e) => !skipped.includes(e.id)),
    ...skipped.flatMap((id) => visible.filter((e) => e.id === id)),
  ]
  const backIndex = backId === null ? -1 : rated.findIndex((e) => e.id === backId)
  const current: Entry | undefined = backIndex >= 0 ? rated[backIndex] : queue[0]
  const currentMark = backIndex >= 0 ? lastMark.get(current!.id) : undefined

  const canPrev = backIndex >= 0 ? backIndex > 0 : rated.length > 0
  const canNext = backIndex >= 0 || queue.length > 1
  const go = (direction: SwipeDirection) => {
    if (direction === 'prev') {
      if (!canPrev) return false
      setBackId(rated[backIndex >= 0 ? backIndex - 1 : rated.length - 1].id)
    } else {
      if (!canNext) return false
      if (backIndex >= 0) setBackId(rated[backIndex + 1]?.id ?? null)
      else setSkipped((s) => [...s.filter((id) => id !== current!.id), current!.id])
    }
    return true
  }
  useHorizontalSwipe(deck, go)

  if (!entries || !lessons || !marks || !disabledTags) return null

  const done = rated.length
  const total = done + queue.length
  const currentLessons = current ? byCreation(lessons.filter((l) => l.entryId === current.id)) : []
  const flipped = current !== undefined && flippedId === current.id
  // У пройденной карточки отмечено то, что поставлено; у непройденной — выбранное сейчас
  const memory = currentMark ? currentMark.memory : current !== undefined && memoryMark?.id === current.id ? memoryMark.mark : null
  // Оценки, поставленные до появления исправления, исправить нельзя: не сохранилось прежнее расписание
  const locked = currentMark !== undefined && currentMark.before === undefined

  const chooseRating = (rating: Exclude<Rating, 'violated'>) => {
    if (!current || currentMark?.rating === rating) return
    void rate(current, rating, memory, undefined, currentMark)
  }
  const chooseMemory = (mark: MemoryMark) => {
    if (!current) return
    const next = memory === mark ? null : mark
    if (!currentMark) setMemoryMark(next && { id: current.id, mark: next })
    else if (currentMark.rating !== 'violated') void rate(current, currentMark.rating, next, undefined, currentMark)
  }

  return (
    <>
      <header className="flex items-end justify-between pb-6">
        <div>
          <Label>{formatDay(day, { weekday: 'long' })}</Label>
          <h1 className="mt-1 font-serif text-[2rem] leading-none">{formatDay(day, { day: 'numeric', month: 'long' })}</h1>
        </div>
        {total > 0 && (
          <div className="-mr-2 flex items-center text-sm text-muted tabular-nums">
            <Step direction="prev" disabled={!canPrev} onClick={() => go('prev')} />
            <span>
              {backIndex >= 0 ? backIndex + 1 : done} <span className="text-line">/</span> {total}
            </span>
            <Step direction="next" disabled={!canNext} onClick={() => go('next')} />
          </div>
        )}
      </header>

      {allTags(entries).length > 0 && (
        <div className="mb-5">
          <TagStrip>
            {allTags(entries).map((tag) => {
              const on = !disabledTags.includes(tag)
              return (
                <TagChip key={tag} on={on} onClick={() => void setTagEnabled(tag, !on)}>
                  {tag}
                </TagChip>
              )
            })}
          </TagStrip>
        </div>
      )}

      <div ref={setDeck} className="flex flex-1 touch-pan-y flex-col">
        {entries.length === 0 ? (
          <Empty onAdd={onAdd} />
        ) : current === undefined ? (
          <Done
            tomorrow={entries.filter((e) => isDue(e, addDays(day, 1)) && passesTagFilter(e, disabledTags)).length}
            hidden={due.length - visible.length}
            onBack={rated.length > 0 ? () => go('prev') : undefined}
          />
        ) : (
          <Card
            key={current.id}
            entry={current}
            number={principleNumbers(entries).get(current.id)}
            lessons={currentLessons}
            flipped={flipped}
            onFlip={() => setFlippedId(flipped ? null : current.id)}
            onEdit={() => onEdit(current.id)}
          />
        )}
      </div>

      {current && (
        <div className="mt-5">
          {!currentMark && currentLessons.length > 0 && !flipped ? (
            <PrimaryButton onClick={() => setFlippedId(current.id)}>Перевернуть</PrimaryButton>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-sm text-muted">{currentMark ? 'Оценено сегодня' : 'Понадобилось?'}</p>
                <div className="flex gap-1.5">
                  {memoryMarks.map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      disabled={locked || currentMark?.rating === 'violated'}
                      onClick={() => chooseMemory(m)}
                      className={`rounded-full border px-3 py-1 text-[13px] transition disabled:opacity-40 ${
                        memory === m ? 'border-ink bg-ink text-paper' : 'border-line text-muted'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {ratings.map(({ rating, label, caption, fill }) => (
                  <RatingButton
                    key={rating}
                    label={label}
                    caption={caption}
                    selected={currentMark?.rating === rating}
                    disabled={locked}
                    onClick={() => chooseRating(rating)}
                  >
                    {fill && <path d={fill} fill="currentColor" />}
                  </RatingButton>
                ))}
                <RatingButton
                  accent
                  label="Нарушил"
                  caption="нарушил"
                  selected={currentMark?.rating === 'violated'}
                  disabled={locked}
                  onClick={() => currentMark?.rating !== 'violated' && setViolation({ entry: current, replaced: currentMark })}
                >
                  <path d="M9 9.5l6 5M15 9.5l-6 5" />
                </RatingButton>
              </div>
            </>
          )}
        </div>
      )}

      {violation && <ViolationSheet entry={violation.entry} replaced={violation.replaced} onClose={() => setViolation(null)} />}
    </>
  )
}

const byCreation = (lessons: Lesson[]) => lessons.sort((a, b) => a.createdAt - b.createdAt)

// Кнопка оценки: шестиугольник с отметкой внутри и мелкая подпись под ним
function RatingButton({
  accent = false,
  label,
  caption,
  selected,
  disabled,
  onClick,
  children,
}: {
  accent?: boolean
  label: string
  caption: string
  selected: boolean
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  const look = selected
    ? accent
      ? 'border-ember bg-ember text-card'
      : 'border-ink bg-ink text-paper'
    : accent
      ? 'border-ember/30 bg-card text-ember'
      : 'border-line bg-card'
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`flex flex-col items-center gap-1 rounded-2xl border pt-2.5 pb-2 transition active:scale-[0.96] disabled:opacity-60 ${look}`}
    >
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
        <path d={HEXAGON} />
        {children}
      </svg>
      <span className={`text-[11px] ${accent || selected ? '' : 'text-muted'}`}>{caption}</span>
    </button>
  )
}

function Done({ tomorrow, hidden, onBack }: { tomorrow: number; hidden: number; onBack: (() => void) | undefined }) {
  return (
    <div className="flex flex-1 animate-rise flex-col items-center justify-center pb-16 text-center">
      <Hexagon />
      <p className="mt-6 font-serif text-[1.7rem]">На сегодня всё</p>
      <p className="mt-2 text-muted">
        {tomorrow === 0 ? 'Завтра повторять нечего' : `Завтра — ${tomorrow} ${pluralRu(tomorrow, ['карточка', 'карточки', 'карточек'])}`}
      </p>
      {hidden > 0 && (
        <p className="mt-1 text-sm text-muted">
          Ещё {hidden} {pluralRu(hidden, ['ждёт', 'ждут', 'ждут'])} под выключенными тегами
        </p>
      )}
      {onBack && (
        <button type="button" onClick={onBack} className="mt-8 rounded-full border border-line px-5 py-2.5 text-sm text-muted active:opacity-60">
          Пройденные сегодня
        </button>
      )}
    </div>
  )
}

function Empty({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-1 animate-rise flex-col items-center justify-center pb-16 text-center">
      <Hexagon />
      <p className="mt-6 font-serif text-[1.7rem]">Кодекс пуст</p>
      <p className="mt-2 max-w-64 text-muted">Запишите то, что вы поняли о жизни. Повторение начнётся сегодня же.</p>
      <button type="button" onClick={onAdd} className="mt-8 rounded-full bg-ink px-6 py-3 text-[15px] text-paper">
        Новая запись
      </button>
    </div>
  )
}

function Hexagon() {
  return (
    <svg viewBox="0 0 24 24" className="size-10 text-ember" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round">
      <path d={HEXAGON} />
    </svg>
  )
}


