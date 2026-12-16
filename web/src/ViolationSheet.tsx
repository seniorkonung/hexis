import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, rate, type Entry, type LessonText, type Mark } from './db'
import { DraftsContext, useDrafts } from './drafts'
import { LessonEditor } from './LessonEditor'
import { Label, LessonFields, PrimaryButton, Sheet } from './ui'
import { isLessonComplete, isLessonEmpty, trimLesson } from './lessons'

// Отметка нарушения: прежние уроки на виду, чтобы переписать нарушенный, а не плодить новый
// replaced — оценка, которую нарушение исправляет; onRated — нарушение отмечено
export function ViolationSheet({
  entry,
  replaced,
  onRated,
  onClose,
}: {
  entry: Entry
  replaced?: Mark
  onRated?: () => void
  onClose: () => void
}) {
  const lessons = useLiveQuery(() => db.lessons.where('entryId').equals(entry.id).sortBy('createdAt'), [entry.id])
  const [lesson, setLesson] = useState<LessonText>({ if: '', then: '' })
  const empty = isLessonEmpty(lesson)
  const { drafts, commit } = useDrafts()

  // Переписанные прежние уроки сохраняются вместе с отметкой
  const submit = async () => {
    await commit()
    onRated?.()
    await rate(entry, 'violated', null, empty ? undefined : trimLesson(lesson), replaced)
    onClose()
  }

  return (
    <Sheet onClose={onClose}>
      <DraftsContext.Provider value={drafts}>
        <h2 className="font-serif text-2xl">Нарушение</h2>
        <p className="mt-2 line-clamp-3 font-serif text-muted">{entry.title}</p>

        {lessons && lessons.length > 0 && (
          <>
            <Label className="mt-8 mb-3">Прежние уроки</Label>
            <div className="space-y-5">
              {lessons.map((l) => (
                <LessonEditor key={l.id} lesson={l} />
              ))}
            </div>
          </>
        )}

        <Label className="mt-8 mb-3">Новый урок</Label>
        <LessonFields value={lesson} onChange={setLesson} />

        <div className="mt-6">
          <PrimaryButton disabled={!empty && !isLessonComplete(lesson)} onClick={() => void submit()}>
            {empty ? 'Отметить без урока' : 'Отметить и записать урок'}
          </PrimaryButton>
        </div>
      </DraftsContext.Provider>
    </Sheet>
  )
}
