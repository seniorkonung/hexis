import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { allTags, db } from './db'

const chip = 'shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] transition active:scale-[0.97]'

export function TagChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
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

// Полоса тегов, которая прокручивается вбок до краёв экрана
export function TagStrip({ children }: { children: ReactNode }) {
  return <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">{children}</div>
}

// Выбор тегов обязательства: существующие переключаются нажатием, новый вводится тут же
export function TagPicker({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const existing = useLiveQuery(() => db.commitments.toArray().then(allTags))
  const [draft, setDraft] = useState<string | null>(null)

  const options = [...new Set([...(existing ?? []), ...value])]
  const toggle = (tag: string) => onChange(value.includes(tag) ? value.filter((t) => t !== tag) : [...value, tag])
  const commit = () => {
    const tag = draft?.trim()
    if (tag && !value.includes(tag)) onChange([...value, tag])
    setDraft(null)
  }

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((tag) => (
        <TagChip key={tag} on={value.includes(tag)} onClick={() => toggle(tag)}>
          {tag}
        </TagChip>
      ))}
      {draft === null ? (
        <button type="button" onClick={() => setDraft('')} className={`${chip} border-dashed border-line text-muted`}>
          + тег
        </button>
      ) : (
        <input
          autoFocus
          value={draft}
          enterKeyHint="done"
          placeholder="Новый тег"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            commit()
          }}
          className={`${chip} w-36 border-ink/15 bg-card text-ink outline-none`}
        />
      )}
    </div>
  )
}
