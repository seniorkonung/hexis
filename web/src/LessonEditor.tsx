import { useState } from 'react'
import { addLesson, deleteLesson, updateLesson, type Lesson, type LessonText } from './db'
import { useDraft } from './drafts'
import { isLessonComplete, trimLesson } from './lessons'
import { LessonFields, LessonView, TextButton } from './ui'

// Урок, который переписывается по нажатию; правка сохраняется главной кнопкой панели.
// Недописанный урок — без «если» или «то» — не сохраняется
export function LessonEditor({ lesson }: { lesson: Lesson }) {
  const [draft, setDraft] = useState<LessonText | null>(null)
  useDraft(lesson.id, async () => {
    if (draft && isLessonComplete(draft)) await updateLesson(lesson.id, trimLesson(draft))
  })

  if (!draft) return <LessonView lesson={lesson} onClick={() => setDraft({ if: lesson.if, then: lesson.then })} />

  return (
    <div>
      <LessonFields value={draft} onChange={setDraft} />
      <div className="mt-1 flex justify-end">
        <TextButton className="text-ember!" onClick={() => void deleteLesson(lesson.id)}>
          Удалить урок
        </TextButton>
      </div>
    </div>
  )
}

// Новый урок к пункту; добавляется главной кнопкой панели, если дописан
export function NewLesson({ entryId }: { entryId: string }) {
  const [draft, setDraft] = useState({ if: '', then: '' })
  useDraft('new-lesson', async () => {
    if (isLessonComplete(draft)) await addLesson(entryId, trimLesson(draft))
  })
  return <LessonFields value={draft} onChange={setDraft} />
}
