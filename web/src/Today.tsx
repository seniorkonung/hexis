import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Days } from './Days'
import { CommitmentCard, DeckCounter } from './Deck'
import { useDeck } from './useDeck'
import { formatDay, today } from './days'
import { close, currentStep, db, globalOrder, isInToday, markDoneToday, setStepDone, unpick, waitingFor } from './db'
import { pluralRu } from './plural'
import { EmptyState, Label, PrimaryButton, SecondaryButton, TextButton } from './ui'

// Выбранное на день, в порядке важности
export function Today({ onAdd, onChoose, onEdit }: { onAdd: () => void; onChoose: () => void; onEdit: (id: string) => void }) {
  const all = useLiveQuery(() => db.commitments.toArray())
  const [showDays, setShowDays] = useState(false)
  const day = today()
  const deck = useDeck(globalOrder(all ?? []).filter((c) => isInToday(c, day)))

  if (!all) return null

  const done = all.filter((c) => c.doneDay === day).length
  const current = deck.current
  const step = current && currentStep(current)

  return (
    <>
      <header className="flex items-end justify-between pb-6">
        {/* Дата открывает прошедшие дни */}
        <button type="button" onClick={() => setShowDays(true)} className="text-left active:opacity-60">
          <Label>{formatDay(day, { weekday: 'long' })}</Label>
          <h1 className="mt-1 flex items-center gap-1.5 font-serif text-[2rem] leading-none">
            {formatDay(day, { day: 'numeric', month: 'long' })}
            <svg viewBox="0 0 24 24" className="size-4 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </h1>
        </button>
        <DeckCounter deck={deck} />
      </header>

      <div ref={deck.setDeck} className="flex flex-1 touch-pan-y flex-col">
        {current ? (
          <CommitmentCard key={current.id} commitment={current} unlocks={waitingFor(all, current.id, day)} day={day} onEdit={() => onEdit(current.id)} />
        ) : all.length === 0 ? (
          <EmptyState title="Обязательств нет" text="Запишите всё, что должны сделать, и расставьте по важности." action={{ label: 'Новое обязательство', onClick: onAdd }} />
        ) : done > 0 ? (
          <EmptyState
            title="На сегодня всё"
            text={`Сделано ${done} ${pluralRu(done, ['обязательство', 'обязательства', 'обязательств'])}`}
            action={{ label: 'Выбрать ещё', onClick: onChoose }}
          />
        ) : (
          <EmptyState title="День не выбран" text="Возьмите в сегодня то, что можете сделать." action={{ label: 'Выбрать', onClick: onChoose }} />
        )}
      </div>

      {current && (
        <div className="mt-5 grid grid-cols-2 gap-2">
          <SecondaryButton onClick={() => void markDoneToday(current.id)}>Сделал сегодня</SecondaryButton>
          <PrimaryButton onClick={() => void (step ? setStepDone(current.id, step.id, true) : close(current.id))}>
            {step ? 'Шаг сделан' : 'Закрыть'}
          </PrimaryButton>
          <TextButton className="col-span-2 -mb-2" onClick={() => void unpick(current.id)}>
            Убрать из сегодня
          </TextButton>
        </div>
      )}

      {showDays && <Days onClose={() => setShowDays(false)} />}
    </>
  )
}
