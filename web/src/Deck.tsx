import { useEffect } from 'react'
import { formatDay } from './days'
import { currentStep, isDeadlineNear, isDeferred, levelIndex, levelLabel, type Commitment } from './db'
import type { useDeck } from './useDeck'
import { DeckStep, Explanation, Label } from './ui'

export function DeckCounter({ deck }: { deck: ReturnType<typeof useDeck> }) {
  if (deck.count === 0) return null
  return (
    <div className="-mr-2 flex items-center text-sm text-muted tabular-nums">
      <DeckStep direction="prev" disabled={deck.index <= 0} onClick={() => deck.go('prev')} />
      <span>
        {deck.index + 1} <span className="text-line">/</span> {deck.count}
      </span>
      <DeckStep direction="next" disabled={deck.index >= deck.count - 1} onClick={() => deck.go('next')} />
    </div>
  )
}

// На месте разбитого обязательства — его первый несделанный шаг с указанием, ради чего он
export function CommitmentCard({ commitment: c, unlocks, day, onEdit }: { commitment: Commitment; unlocks: Commitment[]; day: string; onEdit: () => void }) {
  const step = currentStep(c)
  const doneSteps = c.steps.filter((s) => s.done).length

  // Новая карточка читается с начала, даже если предыдущую долистали до низа
  useEffect(() => {
    document.scrollingElement?.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  return (
    <div className="flex flex-1 animate-rise flex-col">
      <div className="flex flex-1 flex-col rounded-[28px] border border-line bg-card p-7 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.12)]">
        <div className="flex items-center justify-between">
          <Label>
            <span className={c.level === 'burning' ? 'text-ember' : ''}>{levelLabel(c.level)}</span>
            {step && ` · шаг ${doneSteps + 1} из ${c.steps.length}`}
          </Label>
          <button type="button" aria-label="Открыть" onClick={onEdit} className="-m-2 p-2 text-muted transition active:opacity-60">
            <PencilIcon />
          </button>
        </div>
        <div className="flex flex-1 flex-col justify-center py-6">
          <p className={`font-serif text-balance whitespace-pre-wrap ${(step?.title ?? c.title).length > 160 ? 'text-xl leading-snug' : 'text-[1.6rem] leading-[1.3]'}`}>
            {step ? step.title : c.title}
          </p>
          {step ? (
            <p className="mt-3 font-serif text-[17px] leading-snug text-muted">ради: {c.title}</p>
          ) : (
            c.details && <Explanation text={c.details} className="mt-4" />
          )}
          {/* Вернулось после откладывания: причина напоминает, чего ждали */}
          {c.deferral && !isDeferred(c, day) && c.deferral.reason && (
            <p className="mt-5 text-sm text-muted">Было отложено: {c.deferral.reason}</p>
          )}
          <Unlocks commitment={c} unlocks={unlocks} className="mt-5" />
        </div>
        <div className="flex items-center justify-between gap-4 text-sm text-muted">
          <p>{c.category}</p>
          <Deadline commitment={c} day={day} />
        </div>
      </div>
    </div>
  )
}

// Что ждёт это обязательство. Ждущее более высокого уровня выделено: пока блокирующее ниже, оно застрянет
export function Unlocks({ commitment: c, unlocks, className = '' }: { commitment: Commitment; unlocks: Commitment[]; className?: string }) {
  if (unlocks.length === 0) return null
  const stuck = unlocks.some((u) => levelIndex(u.level) < levelIndex(c.level))
  return (
    <p className={`text-sm ${stuck ? 'text-ember' : 'text-muted'} ${className}`}>
      Открывает: {unlocks.map((u) => `${u.title} (${levelLabel(u.level).toLowerCase()})`).join(', ')}
    </p>
  )
}

export function Deadline({ commitment: c, day }: { commitment: Commitment; day: string }) {
  if (!c.deadline) return null
  return (
    <span className={`shrink-0 ${isDeadlineNear(c, day) ? 'text-ember' : ''}`}>
      до {formatDay(c.deadline, { day: 'numeric', month: 'short', year: c.deadline.slice(0, 4) === day.slice(0, 4) ? undefined : 'numeric' })}
    </span>
  )
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3zM13.5 8.5l3 3" />
    </svg>
  )
}
