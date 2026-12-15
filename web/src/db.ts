import Dexie, { type EntityTable } from 'dexie'
import { today } from './days'
import { schedule } from './schedule'

// Инсайт — новая, ещё не проверенная жизнью запись; доказавший пользу инсайт пользователь переводит в пункт кодекса
export type Kind = 'insight' | 'principle'

// Оценка карточки: насколько она понадобилась в жизни с прошлого показа.
// Нарушение — ситуация для пункта была, а пользователь поступил вопреки ему
export type Rating = 'idle' | 'useful' | 'vital' | 'violated'

export type Entry = {
  id: string
  kind: Kind
  title: string
  // Разъяснение к заголовку, бывает длинным; пустое — разъяснения нет
  explanation: string
  focus: boolean
  createdAt: number
  // Дней до следующего показа после оценки
  interval: number
  // День следующего показа
  due: string
  // Оценок «не понадобилось» подряд
  idleStreak: number
  // День последней оценки; карточка в фокусе показывается каждый день, пока её не оценили
  lastRated: string | null
}

// Урок «если — то» к пункту
export type Lesson = {
  id: string
  entryId: string
  if: string
  then: string
  createdAt: number
}

// Оценка в истории карточки
export type Mark = {
  id: string
  entryId: string
  rating: Rating
  at: number
}

export type LessonText = Pick<Lesson, 'if' | 'then'>

export const db = new Dexie('hexis') as Dexie & {
  entries: EntityTable<Entry, 'id'>
  lessons: EntityTable<Lesson, 'id'>
  marks: EntityTable<Mark, 'id'>
}

db.version(1).stores({
  entries: 'id',
  lessons: 'id, entryId',
  marks: 'id, entryId',
})

// Текст записи стал заголовком, к нему добавилось разъяснение
db.version(2)
  .stores({})
  .upgrade((tx) =>
    tx
      .table('entries')
      .toCollection()
      .modify((entry) => {
        entry.title = entry.text
        entry.explanation = ''
        delete entry.text
      }),
  )

export async function addEntry(kind: Kind, title: string, explanation: string) {
  await db.entries.add({
    id: crypto.randomUUID(),
    kind,
    title,
    explanation,
    focus: false,
    createdAt: Date.now(),
    interval: 1,
    due: today(),
    idleStreak: 0,
    lastRated: null,
  })
}

export async function updateEntry(id: string, changes: Partial<Pick<Entry, 'kind' | 'title' | 'explanation' | 'focus' | 'idleStreak'>>) {
  await db.entries.update(id, changes)
}

export async function deleteEntry(id: string) {
  await db.transaction('rw', db.entries, db.lessons, db.marks, async () => {
    await db.lessons.where('entryId').equals(id).delete()
    await db.marks.where('entryId').equals(id).delete()
    await db.entries.delete(id)
  })
}

// Оценка переносит следующий показ; к нарушению можно сразу записать урок
export async function rate(entry: Entry, rating: Rating, lesson?: LessonText) {
  await db.transaction('rw', db.entries, db.marks, db.lessons, async () => {
    await db.entries.update(entry.id, schedule(entry, rating, today()))
    await db.marks.add({ id: crypto.randomUUID(), entryId: entry.id, rating, at: Date.now() })
    if (lesson) await addLesson(entry.id, lesson)
  })
}

export async function addLesson(entryId: string, lesson: LessonText) {
  await db.lessons.add({ id: crypto.randomUUID(), entryId, ...lesson, createdAt: Date.now() })
}

export async function updateLesson(id: string, lesson: LessonText) {
  await db.lessons.update(id, lesson)
}

export async function deleteLesson(id: string) {
  await db.lessons.delete(id)
}
