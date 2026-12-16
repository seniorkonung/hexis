import Dexie, { type EntityTable } from 'dexie'
import { today } from './days'
import { schedule } from './schedule'

// Наставление — новая, ещё не проверенная жизнью запись; доказавшее пользу наставление пользователь переводит в пункт кодекса
export type Kind = 'precept' | 'principle'

// Оценка карточки: насколько она понадобилась в жизни с прошлого показа.
// Нарушение — ситуация для пункта была, а пользователь поступил вопреки ему
export type Rating = 'idle' | 'useful' | 'vital' | 'violated'

// Необязательная вторая оценка: насколько пункт запомнился, въелся
export type MemoryMark = 'remember' | 'forgot'

export type Entry = {
  id: string
  kind: Kind
  title: string
  // Разъяснение к заголовку, бывает длинным; пустое — разъяснения нет
  explanation: string
  // Области жизни, к которым относится запись
  tags: string[]
  focus: boolean
  createdAt: number
  // Интервал по пользе в днях; итоговый растягивает память
  interval: number
  // Ступень памяти: каждая удваивает интервал до следующего показа
  memory: number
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
// Поля расписания записи, которые меняет оценка
export type Schedule = Pick<Entry, 'interval' | 'memory' | 'due' | 'idleStreak' | 'lastRated'>

export type Mark = {
  id: string
  entryId: string
  rating: Rating
  memory: MemoryMark | null
  at: number
  // Расписание до оценки: по нему оценку можно исправить. У оценок до исправления его нет
  before?: Schedule
}

// Теги, выключенные для повторения; новый тег включён
export type Setting = { id: 'disabledTags'; value: string[] }

export type LessonText = Pick<Lesson, 'if' | 'then'>

export const db = new Dexie('hexis') as Dexie & {
  entries: EntityTable<Entry, 'id'>
  lessons: EntityTable<Lesson, 'id'>
  marks: EntityTable<Mark, 'id'>
  settings: EntityTable<Setting, 'id'>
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

// Записи получили теги
db.version(3)
  .stores({ settings: 'id' })
  .upgrade((tx) =>
    tx
      .table('entries')
      .toCollection()
      .modify((entry) => {
        entry.tags = []
      }),
  )

// Записи получили память
db.version(4)
  .stores({})
  .upgrade((tx) =>
    tx
      .table('entries')
      .toCollection()
      .modify((entry) => {
        entry.memory = 0
      }),
  )

// Инсайты переименованы в наставления
db.version(5)
  .stores({})
  .upgrade((tx) =>
    tx
      .table('entries')
      .toCollection()
      .modify((entry) => {
        if (entry.kind === 'insight') entry.kind = 'precept'
      }),
  )

export async function addEntry(kind: Kind, title: string, explanation: string, tags: string[]) {
  await db.entries.add({
    id: crypto.randomUUID(),
    kind,
    title,
    explanation,
    tags,
    focus: false,
    createdAt: Date.now(),
    interval: 1,
    memory: 0,
    due: today(),
    idleStreak: 0,
    lastRated: null,
  })
}

export async function updateEntry(id: string, changes: Partial<Pick<Entry, 'kind' | 'title' | 'explanation' | 'tags' | 'focus' | 'idleStreak'>>) {
  await db.entries.update(id, changes)
}

export async function deleteEntry(id: string) {
  await db.transaction('rw', db.entries, db.lessons, db.marks, async () => {
    await db.lessons.where('entryId').equals(id).delete()
    await db.marks.where('entryId').equals(id).delete()
    await db.entries.delete(id)
  })
}

// Оценка переносит следующий показ; к нарушению можно сразу записать урок.
// Исправленная оценка заменяет прежнюю: расписание считается так, будто прежней не было
export async function rate(entry: Entry, rating: Rating, memory: MemoryMark | null, lesson?: LessonText, replaced?: Mark) {
  const before: Schedule = replaced?.before ?? {
    interval: entry.interval,
    memory: entry.memory,
    due: entry.due,
    idleStreak: entry.idleStreak,
    lastRated: entry.lastRated,
  }
  await db.transaction('rw', db.entries, db.marks, db.lessons, async () => {
    await db.entries.update(entry.id, schedule({ ...entry, ...before }, rating, memory, today()))
    if (replaced) await db.marks.delete(replaced.id)
    // Исправленная оценка остаётся на месте прежней в порядке пройденных
    await db.marks.add({ id: crypto.randomUUID(), entryId: entry.id, rating, memory, at: replaced?.at ?? Date.now(), before })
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

export async function setTagEnabled(tag: string, enabled: boolean) {
  await db.transaction('rw', db.settings, async () => {
    const disabled = (await db.settings.get('disabledTags'))?.value ?? []
    await db.settings.put({ id: 'disabledTags', value: enabled ? disabled.filter((t) => t !== tag) : [...disabled, tag] })
  })
}

// Теги существуют, пока хотя бы одна запись их носит
export const allTags = (entries: Entry[]) => [...new Set(entries.flatMap((e) => e.tags))].sort((a, b) => a.localeCompare(b, 'ru'))
