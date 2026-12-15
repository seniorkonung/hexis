import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { formatDay, today } from './days'
import { db, deleteEntry, updateEntry, type Entry } from './db'
import { DraftsContext, useDraft, useDrafts } from './drafts'
import { LessonEditor, NewLesson } from './LessonEditor'
import { pluralRu } from './plural'
import { isSiftCandidate, principleNumbers } from './schedule'
import { TagPicker } from './Tags'
import { EntryFields, EntryLabel, Explanation, Label, Sheet, TextButton } from './ui'
import { ViolationSheet } from './ViolationSheet'

export function EntrySheet({ id, initialEditing, onClose }: { id: string; initialEditing: boolean; onClose: () => void }) {
  const entries = useLiveQuery(() => db.entries.toArray())
  const lessons = useLiveQuery(() => db.lessons.where('entryId').equals(id).sortBy('createdAt'), [id])
  const violations = useLiveQuery(
    () => db.marks.where('entryId').equals(id).filter((m) => m.rating === 'violated').sortBy('at'),
    [id],
  )
  const [editing, setEditing] = useState(initialEditing)
  const [addingLesson, setAddingLesson] = useState(false)
  const [violating, setViolating] = useState(false)
  const { drafts, commit } = useDrafts()

  const entry = entries?.find((e) => e.id === id)
  if (!entry || !lessons || !violations) return null

  const remove = async () => {
    if (!confirm('Удалить запись вместе с уроками и историей?')) return
    onClose()
    await deleteEntry(entry.id)
  }

  const lastViolation = violations.at(-1)

  return (
    <>
      <Sheet onClose={onClose}>
        <DraftsContext.Provider value={drafts}>
          <div className="flex items-center justify-between">
            <EntryLabel entry={entry} number={principleNumbers(entries!).get(entry.id)} />
            <TextButton className="-my-2 font-medium text-ink!" onClick={() => void commit().then(onClose)}>
              Готово
            </TextButton>
          </div>

          {editing ? (
            <TextEditor entry={entry} />
          ) : (
            <div onClick={() => setEditing(true)} className="mt-3">
              <p className="font-serif text-2xl leading-[1.3] whitespace-pre-wrap">{entry.title}</p>
              {entry.explanation && <Explanation text={entry.explanation} className="mt-4" />}
              {entry.tags.length > 0 && <p className="mt-4 text-sm text-muted">{entry.tags.join(' · ')}</p>}
            </div>
          )}

          {isSiftCandidate(entry) && (
            <div className="mt-6 rounded-2xl bg-paper p-4">
              <p className="text-[15px]">
                {entry.idleStreak} {pluralRu(entry.idleStreak, ['раз', 'раза', 'раз'])} подряд не понадобилось. Отсеять?
              </p>
              <div className="mt-2 flex gap-5">
                <TextButton className="text-ember!" onClick={() => void remove()}>
                  Отсеять
                </TextButton>
                <TextButton onClick={() => void updateEntry(entry.id, { idleStreak: 0 })}>Оставить</TextButton>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            <Chip active={entry.focus} onClick={() => void updateEntry(entry.id, { focus: !entry.focus })}>
              {entry.focus ? 'В фокусе' : 'В фокус'}
            </Chip>
            <Chip onClick={() => setViolating(true)}>Нарушил</Chip>
            {entry.kind === 'insight' && <Chip onClick={() => void updateEntry(entry.id, { kind: 'principle' })}>В кодекс</Chip>}
          </div>

          <Label className="mt-9 mb-4">Уроки</Label>
          <div className="space-y-6">
            {lessons.map((l) => (
              <LessonEditor key={l.id} lesson={l} />
            ))}
            {addingLesson ? (
              <NewLesson entryId={entry.id} />
            ) : (
              <TextButton onClick={() => setAddingLesson(true)}>+ Урок «если — то»</TextButton>
            )}
          </div>

          <div className="mt-9 space-y-1 border-t border-line pt-4 text-sm text-muted">
            <p>
              {violations.length === 0
                ? 'Нарушений не было'
                : `${violations.length} ${pluralRu(violations.length, ['нарушение', 'нарушения', 'нарушений'])}, последнее — ${new Date(
                    lastViolation!.at,
                  ).toLocaleDateString('ru', { day: 'numeric', month: 'long' })}`}
            </p>
            <p>
              Следующий показ —{' '}
              {entry.due <= today()
                ? 'сегодня'
                : formatDay(entry.due, { day: 'numeric', month: 'long', year: entry.due.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric' })}
            </p>
            {entry.memory > 0 && <p>Запомнено — показывается в {2 ** entry.memory} {pluralRu(2 ** entry.memory, ['раз', 'раза', 'раз'])} реже</p>}
            <TextButton className="text-ember!" onClick={() => void remove()}>
              Удалить запись
            </TextButton>
          </div>
        </DraftsContext.Provider>
      </Sheet>

      {violating && <ViolationSheet entry={entry} onClose={() => setViolating(false)} />}
    </>
  )
}

// Правка заголовка, разъяснения и тегов; сохраняется кнопкой «Готово». Без заголовка запись не сохраняется
function TextEditor({ entry }: { entry: Entry }) {
  const [draft, setDraft] = useState({ title: entry.title, explanation: entry.explanation })
  const [tags, setTags] = useState(entry.tags)
  useDraft('entry', async () => {
    if (draft.title.trim()) await updateEntry(entry.id, { title: draft.title.trim(), explanation: draft.explanation.trim(), tags })
  })
  return (
    <div className="mt-3">
      <EntryFields {...draft} titlePlaceholder="Заголовок" onChange={setDraft} />
      <div className="mt-3">
        <TagPicker value={tags} onChange={setTags} />
      </div>
    </div>
  )
}

function Chip({ active = false, onClick, children }: { active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-4 py-2 text-sm transition active:scale-[0.97] ${
        active ? 'border-ember bg-ember text-card' : 'border-line'
      }`}
    >
      {children}
    </button>
  )
}
