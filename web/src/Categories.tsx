import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { allCategories, db, LEVELS, OTHER, type Level } from './db'
import { Segmented } from './ui'

const chip = 'shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] transition active:scale-[0.97]'

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${chip} ${on ? 'border-ink/15 bg-card text-ink shadow-sm' : 'border-dashed border-line text-muted'}`}
    >
      {children}
    </button>
  )
}

// Полоса фильтра по категории, которая прокручивается вбок до краёв экрана. null — все категории
export function CategoryFilter({ categories, value, onChange }: { categories: string[]; value: string | null; onChange: (value: string | null) => void }) {
  return (
    <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
      <Chip on={value === null} onClick={() => onChange(null)}>
        Все
      </Chip>
      {categories.map((c) => (
        <Chip key={c} on={value === c} onClick={() => onChange(value === c ? null : c)}>
          {c}
        </Chip>
      ))}
    </div>
  )
}

// Выбор категории обязательства: существующие выбираются нажатием, новая вводится тут же
export function CategoryPicker({ value, onChange }: { value: string; onChange: (category: string) => void }) {
  const existing = useLiveQuery(() => db.commitments.toArray().then(allCategories))
  const [draft, setDraft] = useState<string | null>(null)

  const options = [...new Set([...(existing ?? []), value, OTHER])]
  const commit = () => {
    const category = draft?.trim()
    if (category) onChange(category)
    setDraft(null)
  }

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((c) => (
        <Chip key={c} on={value === c} onClick={() => onChange(c)}>
          {c}
        </Chip>
      ))}
      {draft === null ? (
        <button type="button" onClick={() => setDraft('')} className={`${chip} border-dashed border-line text-muted`}>
          + категория
        </button>
      ) : (
        <input
          autoFocus
          value={draft}
          enterKeyHint="done"
          placeholder="Новая категория"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            commit()
          }}
          className={`${chip} w-40 border-ink/15 bg-card text-ink outline-none`}
        />
      )}
    </div>
  )
}

export function LevelPicker({ value, onChange }: { value: Level; onChange: (level: Level) => void }) {
  return <Segmented value={value} onChange={onChange} options={LEVELS} />
}
