import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { CommitmentCard, DeckCounter } from './Deck'
import { useDeck } from './useDeck'
import { today } from './days'
import { CategoryFilter } from './Categories'
import { allCategories, db, globalOrder, waitingFor, isAvailable, isInToday, pick } from './db'
import { EmptyState, Label, PrimaryButton } from './ui'

// Выбор дня: всё, что можно сделать, по порядку важности; фильтр показывает одну категорию
export function Choose({ onEdit }: { onEdit: (id: string) => void }) {
  const all = useLiveQuery(() => db.commitments.toArray())
  const [category, setCategory] = useState<string | null>(null)
  const day = today()

  const categories = allCategories(all ?? [])
  // Категория могла исчезнуть вместе с последним открытым обязательством в ней
  const selected = category !== null && categories.includes(category) ? category : null
  const deck = useDeck(globalOrder(all ?? []).filter((c) => isAvailable(c, day) && (selected === null || c.category === selected)))

  if (!all) return null

  const picked = all.filter((c) => isInToday(c, day)).length
  const current = deck.current

  return (
    <>
      <header className="flex items-end justify-between pb-6">
        <div>
          <Label>В сегодня — {picked}</Label>
          <h1 className="mt-1 font-serif text-[2rem] leading-none">Выбор</h1>
        </div>
        <DeckCounter deck={deck} />
      </header>

      {categories.length > 1 && (
        <div className="mb-5">
          <CategoryFilter categories={categories} value={selected} onChange={setCategory} />
        </div>
      )}

      <div ref={deck.setDeck} className="flex flex-1 touch-pan-y flex-col">
        {current ? (
          <CommitmentCard key={current.id} commitment={current} unlocks={waitingFor(all, current.id, day)} day={day} onEdit={() => onEdit(current.id)} />
        ) : (
          <EmptyState
            title="Выбирать нечего"
            text={selected === null ? 'Всё, что можно сделать, уже в сегодня или отложено.' : `В категории «${selected}» выбирать нечего.`}
          />
        )}
      </div>

      {current && (
        <div className="mt-5">
          <PrimaryButton onClick={() => void pick(current.id)}>В сегодня</PrimaryButton>
        </div>
      )}
    </>
  )
}
