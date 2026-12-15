import { useState } from 'react'
import { addLesson, deleteLesson, updateLesson, type Lesson } from './db'
import { isLessonComplete, trimLesson } from './lessons'
import { LessonFields, LessonView, TextButton } from './ui'

// Урок, который переписывается по нажатию
export function LessonEditor({ lesson }: { lesson: Lesson }) {
  const [draft, setDraft] = useState<Lesson | null>(null)

  if (!draft) return <LessonView lesson={lesson} onClick={() => setDraft(lesson)} />

  return (
    <div>
      <LessonFields value={draft} onChange={(v) => setDraft({ ...draft, ...v })} />
      <div className="mt-1 flex justify-between">
        <TextButton className="text-ember" onClick={() => void deleteLesson(lesson.id)}>
          Удалить
        </TextButton>
        <div className="flex gap-5">
          <TextButton onClick={() => setDraft(null)}>Отмена</TextButton>
          <TextButton
            className="font-medium text-ink!"
            disabled={!isLessonComplete(draft)}
            onClick={() => void updateLesson(lesson.id, trimLesson(draft)).then(() => setDraft(null))}
          >
            Сохранить
          </TextButton>
        </div>
      </div>
    </div>
  )
}

// Новый урок к пункту
export function NewLesson({ entryId, onDone }: { entryId: string; onDone: () => void }) {
  const [draft, setDraft] = useState({ if: '', then: '' })
  return (
    <div>
      <LessonFields value={draft} onChange={setDraft} />
      <div className="mt-1 flex justify-end gap-5">
        <TextButton onClick={onDone}>Отмена</TextButton>
        <TextButton
          className="font-medium text-ink!"
          disabled={!isLessonComplete(draft)}
          onClick={() => void addLesson(entryId, trimLesson(draft)).then(onDone)}
        >
          Добавить
        </TextButton>
      </div>
    </div>
  )
}
