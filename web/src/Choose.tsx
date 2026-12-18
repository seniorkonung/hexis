import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { CommitmentCard, DeckCounter } from './Deck'
import { useDeck } from './useDeck'
import { today } from './days'
import { allTags, byRank, db, isAvailable, isInToday, pick } from './db'
import { TagChip, TagStrip } from './Tags'
import { EmptyState, Label, PrimaryButton } from './ui'

// Выбор дня: всё, что можно сделать, по порядку важности; тег показывает одну область жизни
export function Choose({ onEdit }: { onEdit: (id: string) => void }) {
  const all = useLiveQuery(() => db.commitments.toArray())
  const [tag, setTag] = useState<string | null>(null)
  const day = today()

  const tags = allTags(all ?? [])
  // Тег мог исчезнуть вместе с последним открытым обязательством, которое его носило
  const selected = tag !== null && tags.includes(tag) ? tag : null
  const deck = useDeck(
    (all ?? []).filter((c) => isAvailable(c, day) && (selected === null || c.tags.includes(selected))).sort(byRank),
  )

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

      {tags.length > 0 && (
        <div className="mb-5">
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

      <div ref={deck.setDeck} className="flex flex-1 touch-pan-y flex-col">
        {current ? (
          <CommitmentCard key={current.id} commitment={current} day={day} onEdit={() => onEdit(current.id)} />
        ) : (
          <EmptyState
            title="Выбирать нечего"
            text={selected === null ? 'Всё, что можно сделать, уже в сегодня или отложено.' : `С тегом «${selected}» выбирать нечего.`}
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
