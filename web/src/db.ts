import Dexie, { type EntityTable } from 'dexie'
import { addDays, today } from './days'

// Шаг большого обязательства; шаги упорядочены внутри обязательства, а важность у них — от него
export type Step = { id: string; title: string; done: boolean }

// Отложенное не попадает в стопку; отложенное до даты возвращается в этот день.
// Причина необязательна — например, чего пользователь ждёт
export type Deferral = { until: string | null; reason: string }

export type Commitment = {
  id: string
  title: string
  // Подробности к заголовку; пустые — подробностей нет
  details: string
  // Области жизни; фильтруют стопку, порядок не делят
  tags: string[]
  // Место в общем порядке важности: меньше — важнее
  rank: number
  steps: Step[]
  // Срок виден на карточке, но порядок не меняет
  deadline: string | null
  deferral: Deferral | null
  // День, когда обязательство взято в «сегодня»
  pickedDay: string | null
  // День, когда отмечено «сделал сегодня»
  doneDay: string | null
  // Закрытое попадает в историю выполненных
  closedAt: number | null
  createdAt: number
}

export type CommitmentFields = Pick<Commitment, 'title' | 'details' | 'tags' | 'deadline'>

// Кодекс жил в базе «hexis»; обязательства — в отдельной, старая остаётся на устройстве нетронутой
export const db = new Dexie('hexis-commitments') as Dexie & {
  commitments: EntityTable<Commitment, 'id'>
}

db.version(1).stores({ commitments: 'id' })

export const byRank = (a: Commitment, b: Commitment) => a.rank - b.rank
export const isOpen = (c: Commitment) => c.closedAt === null
export const isDeferred = (c: Commitment, day: string) => c.deferral !== null && (c.deferral.until === null || c.deferral.until > day)
export const currentStep = (c: Commitment) => c.steps.find((s) => !s.done)
export const isInToday = (c: Commitment, day: string) => isOpen(c) && c.pickedDay === day && c.doneDay !== day
// Стопка выбора: всё, что можно сделать и ещё не взято сегодня
export const isAvailable = (c: Commitment, day: string) => isOpen(c) && !isDeferred(c, day) && c.pickedDay !== day && c.doneDay !== day
// Близкий срок подсвечивается за три дня, просроченный — тоже
export const isDeadlineNear = (c: Commitment, day: string) => c.deadline !== null && c.deadline <= addDays(day, 3)

export async function addCommitment(fields: CommitmentFields) {
  const id = crypto.randomUUID()
  await db.transaction('rw', db.commitments, async () => {
    const ranks = (await db.commitments.toArray()).map((c) => c.rank)
    // Пока пользователь не сравнил, новое стоит в самом конце
    await db.commitments.add({
      id,
      ...fields,
      rank: Math.max(-1, ...ranks) + 1,
      steps: [],
      deferral: null,
      pickedDay: null,
      doneDay: null,
      closedAt: null,
      createdAt: Date.now(),
    })
  })
  return id
}

export async function updateCommitment(id: string, changes: Partial<CommitmentFields & Pick<Commitment, 'steps'>>) {
  await db.commitments.update(id, changes)
}

// Ставит обязательство перед другим (null — в конец) и перенумеровывает открытые подряд
export async function place(id: string, beforeId: string | null) {
  await db.transaction('rw', db.commitments, async () => {
    const order = (await db.commitments.toArray())
      .filter((c) => isOpen(c) && c.id !== id)
      .sort(byRank)
      .map((c) => c.id)
    order.splice(beforeId === null ? order.length : order.indexOf(beforeId), 0, id)
    await db.commitments.bulkUpdate(order.map((key, rank) => ({ key, changes: { rank } })))
  })
}

// Взятое в «сегодня» больше не отложено
export const pick = (id: string) => db.commitments.update(id, { pickedDay: today(), deferral: null })
export const markDoneToday = (id: string) => db.commitments.update(id, { doneDay: today() })
export const close = (id: string) => db.commitments.update(id, { closedAt: Date.now(), doneDay: today() })
export const reopen = (id: string) => db.commitments.update(id, { closedAt: null, doneDay: null })
// Отложенное уходит и из «сегодня»
export const defer = (id: string, deferral: Deferral) => db.commitments.update(id, { deferral, pickedDay: null })
export const resume = (id: string) => db.commitments.update(id, { deferral: null })
export const deleteCommitment = (id: string) => db.commitments.delete(id)

export const completeStep = (c: Commitment, stepId: string) =>
  updateCommitment(c.id, { steps: c.steps.map((s) => (s.id === stepId ? { ...s, done: true } : s)) })

// Теги существуют, пока хотя бы одно открытое обязательство их носит
export const allTags = (commitments: Commitment[]) =>
  [...new Set(commitments.filter(isOpen).flatMap((c) => c.tags))].sort((a, b) => a.localeCompare(b, 'ru'))
