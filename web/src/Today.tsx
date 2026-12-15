import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { addDays, formatDay, today } from './days'
import { allTags, db, rate, setTagEnabled, type Entry, type Lesson, type MemoryMark, type Rating } from './db'
import { pluralRu } from './plural'
import { isDue, passesTagFilter, principleNumbers, reviewOrder } from './schedule'
import { TagChip, TagStrip } from './Tags'
import { EntryLabel, Explanation, Label, LessonView, PrimaryButton } from './ui'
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
  const disabledTags = useLiveQuery(() => db.settings.get('disabledTags').then((s) => s?.value ?? []))
  const [flippedId, setFlippedId] = useState<string | null>(null)
  // Необязательная отметка памяти к текущей карточке; применяется вместе с оценкой пользы
  const [memoryMark, setMemoryMark] = useState<{ id: string; mark: MemoryMark } | null>(null)
  const [violated, setViolated] = useState<Entry | null>(null)

  if (!entries || !lessons || !disabledTags) return null

  const day = today()
  const due = entries.filter((e) => isDue(e, day))
  const queue = due.filter((e) => passesTagFilter(e, disabledTags)).sort(reviewOrder)
  const done = entries.filter((e) => e.lastRated === day).length
  const total = done + queue.length
  const current = queue.at(0)
  const currentLessons = current ? byCreation(lessons.filter((l) => l.entryId === current.id)) : []
  const flipped = current !== undefined && flippedId === current.id
  const mark = current !== undefined && memoryMark?.id === current.id ? memoryMark.mark : null

  return (
    <>
      <header className="flex items-end justify-between pb-6">
        <div>
          <Label>{formatDay(day, { weekday: 'long' })}</Label>
          <h1 className="mt-1 font-serif text-[2rem] leading-none">{formatDay(day, { day: 'numeric', month: 'long' })}</h1>
        </div>
        {total > 0 && (
          <p className="pb-0.5 text-sm text-muted tabular-nums">
            {done} <span className="text-line">/</span> {total}
          </p>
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

      {entries.length === 0 ? (
        <Empty onAdd={onAdd} />
      ) : current === undefined ? (
        <Done
          tomorrow={entries.filter((e) => isDue(e, addDays(day, 1)) && passesTagFilter(e, disabledTags)).length}
          hidden={due.length - queue.length}
        />
      ) : (
        <>
          <Card
            key={current.id}
            entry={current}
            number={principleNumbers(entries).get(current.id)}
            lessons={currentLessons}
            flipped={flipped}
            onFlip={() => setFlippedId(flipped ? null : current.id)}
            onEdit={() => onEdit(current.id)}
          />
          <div className="mt-5">
            {currentLessons.length > 0 && !flipped ? (
              <PrimaryButton onClick={() => setFlippedId(current.id)}>Перевернуть</PrimaryButton>
            ) : (
              <>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-sm text-muted">Понадобилось?</p>
                  <div className="flex gap-1.5">
                    {memoryMarks.map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMemoryMark(mark === m ? null : { id: current.id, mark: m })}
                        className={`rounded-full border px-3 py-1 text-[13px] transition ${
                          mark === m ? 'border-ink bg-ink text-paper' : 'border-line text-muted'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {ratings.map(({ rating, label, caption, fill }) => (
                    <RatingButton key={rating} label={label} caption={caption} onClick={() => void rate(current, rating, mark)}>
                      {fill && <path d={fill} fill="currentColor" />}
                    </RatingButton>
                  ))}
                  <RatingButton accent label="Нарушил" caption="нарушил" onClick={() => setViolated(current)}>
                    <path d="M9 9.5l6 5M15 9.5l-6 5" />
                  </RatingButton>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {violated && <ViolationSheet entry={violated} onClose={() => setViolated(null)} />}
    </>
  )
}

const byCreation = (lessons: Lesson[]) => lessons.sort((a, b) => a.createdAt - b.createdAt)

// Двусторонняя карточка: пункт на лицевой стороне, его уроки — на обратной
function Card({
  entry,
  number,
  lessons,
  flipped,
  onFlip,
  onEdit,
}: {
  entry: Entry
  number: number | undefined
  lessons: Lesson[]
  flipped: boolean
  onFlip: () => void
  onEdit: () => void
}) {
  const canFlip = lessons.length > 0
  const ref = useRef<HTMLDivElement>(null)
  // Сторона, которая сейчас нарисована; отстаёт от flipped на первую половину поворота
  const [shownBack, setShownBack] = useState(flipped)
  const turning = useRef<Animation | null>(null)

  // Первая половина поворота: карточка встаёт ребром
  useEffect(() => {
    if (flipped === shownBack) return
    const half = ref.current!.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(90deg)' }], {
      duration: 180,
      easing: 'cubic-bezier(.4,0,1,1)',
      fill: 'forwards',
    })
    turning.current = half
    half.finished.then(() => setShownBack(flipped)).catch(() => {})
    return () => half.cancel()
  }, [flipped, shownBack])

  // Вторая половина: другая сторона уже нарисована, и высота карточки сменилась, пока её не видно
  useLayoutEffect(() => {
    const card = ref.current!
    if (!turning.current) return
    turning.current.cancel()
    turning.current = null
    card.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0deg)' }], { duration: 240, easing: 'cubic-bezier(0,0,.2,1)' })
    revealTop(card)
  }, [shownBack])

  // Новая карточка читается с начала, даже если предыдущую долистали до низа
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const edit = (
    <button
      type="button"
      aria-label="Изменить"
      onClick={(e) => {
        e.stopPropagation()
        onEdit()
      }}
      className="-m-2 p-2 text-muted transition active:opacity-60"
    >
      <PencilIcon />
    </button>
  )

  return (
    <div className="flex flex-1 animate-rise flex-col perspective-[1800px]" onClick={canFlip ? onFlip : undefined}>
      <div
        ref={ref}
        className="flex flex-1 flex-col rounded-[28px] border border-line bg-card p-7 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.12)]"
      >
        {shownBack ? (
          <>
            <div className="flex items-center justify-between">
              <Label>Уроки</Label>
              {edit}
            </div>
            <div className="flex flex-1 flex-col justify-center gap-6 py-6">
              {lessons.map((lesson) => (
                <LessonView key={lesson.id} lesson={lesson} />
              ))}
            </div>
            <p className="line-clamp-2 font-serif text-sm text-muted">{entry.title}</p>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <EntryLabel entry={entry} number={number} />
              {edit}
            </div>
            {entry.explanation ? (
              <div className="flex-1 py-6">
                <p className={`font-serif text-balance whitespace-pre-wrap ${entry.title.length > 120 ? 'text-xl leading-snug' : 'text-[1.5rem] leading-[1.3]'}`}>
                  {entry.title}
                </p>
                <Explanation text={entry.explanation} className="mt-4" />
              </div>
            ) : (
              <div className="flex flex-1 items-center py-6">
                <p className={`font-serif whitespace-pre-wrap text-balance ${entry.title.length > 220 ? 'text-xl leading-snug' : 'text-[1.7rem] leading-[1.3]'}`}>
                  {entry.title}
                </p>
              </div>
            )}
              {(canFlip || entry.tags.length > 0) && (
              <div className="flex items-center justify-between gap-4 text-sm text-muted">
                <p>{entry.tags.join(' · ')}</p>
                {canFlip && (
                  <p className="flex shrink-0 items-center gap-2">
                    <FlipIcon />
                    {lessons.length} {pluralRu(lessons.length, ['урок', 'урока', 'уроков'])}
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// Если начало карточки ушло выше экрана, страница подкручивается к нему
function revealTop(card: HTMLElement) {
  const top = card.getBoundingClientRect().top
  if (top < 0) window.scrollBy({ top: top - 16, behavior: 'smooth' })
}

// Кнопка оценки: шестиугольник с отметкой внутри и мелкая подпись под ним
function RatingButton({
  accent = false,
  label,
  caption,
  onClick,
  children,
}: {
  accent?: boolean
  label: string
  caption: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`flex flex-col items-center gap-1 rounded-2xl border bg-card pt-2.5 pb-2 transition active:scale-[0.96] ${
        accent ? 'border-ember/30 text-ember' : 'border-line'
      }`}
    >
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
        <path d={HEXAGON} />
        {children}
      </svg>
      <span className={`text-[11px] ${accent ? '' : 'text-muted'}`}>{caption}</span>
    </button>
  )
}

function Done({ tomorrow, hidden }: { tomorrow: number; hidden: number }) {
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

function FlipIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5" />
    </svg>
  )
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3zM13.5 8.5l3 3" />
    </svg>
  )
}
