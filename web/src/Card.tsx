import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Entry, Lesson } from './db'
import { pluralRu } from './plural'
import { EntryLabel, Explanation, Label, LessonView } from './ui'

// Двусторонняя карточка: пункт на лицевой стороне, его уроки — на обратной
export function Card({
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
    const scroller = ref.current!.closest('[data-scroller]') ?? document.scrollingElement
    scroller?.scrollTo({ top: 0, behavior: 'smooth' })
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
        className="flex flex-1 scroll-mt-4 flex-col rounded-[28px] border border-line bg-card p-7 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.12)]"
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
  if (card.getBoundingClientRect().top < 0) card.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
