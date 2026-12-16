import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { allTags, db, type Kind } from './db'
import { pluralRu } from './plural'
import { isSiftCandidate, principleNumbers } from './schedule'
import { Reader } from './Reader'
import { TagChip, TagStrip } from './Tags'
import { Segmented } from './ui'

export function Codex({ onEdit }: { onEdit: (id: string) => void }) {
  const entries = useLiveQuery(() => db.entries.toArray())
  const lessons = useLiveQuery(() => db.lessons.toArray())
  const marks = useLiveQuery(() => db.marks.toArray())
  const [kind, setKind] = useState<Kind>('principle')
  const [tag, setTag] = useState<string | null>(null)
  const [readingId, setReadingId] = useState<string | null>(null)

  if (!entries || !lessons || !marks) return null

  const numbers = principleNumbers(entries)
  const tags = allTags(entries)
  // Тег мог исчезнуть вместе с последней записью, которая его носила
  const selected = tag !== null && tags.includes(tag) ? tag : null
  const tagged = selected === null ? entries : entries.filter((e) => e.tags.includes(selected))
  const count = (k: Kind) => tagged.filter((e) => e.kind === k).length
  const shown = tagged
    .filter((e) => e.kind === kind)
    .sort((a, b) => Number(b.focus) - Number(a.focus) || a.createdAt - b.createdAt)

  return (
    <>
      <header className="pb-5">
        <h1 className="font-serif text-[2rem] leading-none">Кодекс</h1>
      </header>

      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          ['principle', <Tab key="p" label="Пункты" count={count('principle')} />],
          ['precept', <Tab key="i" label="Наставления" count={count('precept')} />],
        ]}
      />

      {tags.length > 0 && (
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
          {selected !== null
            ? `${kind === 'principle' ? 'Пунктов' : 'Наставлений'} с тегом «${selected}» нет.`
            : kind === 'principle'
            ? 'Пунктов пока нет. Переведите сюда наставление, доказавшее пользу, или запишите пункт сразу.'
            : 'Наставлений нет. Сюда попадает всё новое, что вы поняли.'}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {shown.map((entry) => {
            const lessonCount = lessons.filter((l) => l.entryId === entry.id).length
            const violationCount = marks.filter((m) => m.entryId === entry.id && m.rating === 'violated').length
            const meta = [
              ...entry.tags,
              lessonCount > 0 && `${lessonCount} ${pluralRu(lessonCount, ['урок', 'урока', 'уроков'])}`,
              violationCount > 0 && `${violationCount} ${pluralRu(violationCount, ['нарушение', 'нарушения', 'нарушений'])}`,
            ].filter(Boolean)
            return (
              <li key={entry.id}>
                <button type="button" onClick={() => setReadingId(entry.id)} className="flex w-full gap-4 py-4 text-left active:opacity-60">
                  {kind === 'principle' && (
                    <span className="w-5 shrink-0 pt-0.5 text-right font-serif text-sm text-muted tabular-nums">{numbers.get(entry.id)}</span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-3 font-serif text-[17px] leading-snug whitespace-pre-wrap">{entry.title}</p>
                    {entry.explanation && <p className="mt-1 line-clamp-2 font-serif text-[15px] leading-snug text-muted">{entry.explanation}</p>}
                    {(entry.focus || isSiftCandidate(entry) || meta.length > 0) && (
                      <p className="mt-1.5 text-[13px] text-muted">
                        {entry.focus && <span className="text-ember">в фокусе</span>}
                        {entry.focus && meta.length > 0 && ' · '}
                        {meta.join(' · ')}
                        {isSiftCandidate(entry) && <span className="text-ember">{entry.focus || meta.length > 0 ? ' · ' : ''}можно отсеять</span>}
                      </p>
                    )}
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {readingId && <Reader list={shown} startId={readingId} onEdit={onEdit} onClose={() => setReadingId(null)} />}
    </>
  )
}

function Tab({ label, count }: { label: string; count: number }) {
  return (
    <>
      {label} <span className="text-muted tabular-nums">{count}</span>
    </>
  )
}
