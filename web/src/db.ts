import Dexie, { type EntityTable } from 'dexie'
import { addDays, dayOf, today } from './days'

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

// Строка журнала: что было с обязательством в этот день. Заголовок хранится копией:
// прошлый день читается, даже если обязательство переименовали или удалили
export type DayRecord = {
  id: string
  day: string
  commitmentId: string
  title: string
  // Взято в «сегодня»: без итога значит «не сделано»
  picked: boolean
  done: boolean
  closed: boolean
  // Отложено после того, как было взято
  deferred: boolean
  // Шаги, сделанные в этот день
  steps: string[]
  at: number
}

export type CommitmentFields = Pick<Commitment, 'title' | 'details' | 'tags' | 'deadline'>

// Кодекс жил в базе «hexis»; обязательства — в отдельной, старая остаётся на устройстве нетронутой
export const db = new Dexie('hexis-commitments') as Dexie & {
  commitments: EntityTable<Commitment, 'id'>
  days: EntityTable<DayRecord, 'id'>
}

db.version(1).stores({ commitments: 'id' })

const blankRecord = (day: string, c: Pick<Commitment, 'id' | 'title'>, at: number): DayRecord => ({
  id: `${day} ${c.id}`,
  day,
  commitmentId: c.id,
  title: c.title,
  picked: false,
  done: false,
  closed: false,
  deferred: false,
  steps: [],
  at,
})

// Появился журнал дней. Из прошлого восстанавливается то, что сохранилось: последний выбор,
// последнее «сделал сегодня» и день закрытия
db.version(2)
  .stores({ days: 'id, day' })
  .upgrade(async (tx) => {
    const records = new Map<string, DayRecord>()
    const record = (day: string, c: Commitment) => {
      const r = records.get(`${day} ${c.id}`) ?? blankRecord(day, c, c.createdAt)
      records.set(r.id, r)
      return r
    }
    for (const c of (await tx.table('commitments').toArray()) as Commitment[]) {
      if (c.pickedDay) record(c.pickedDay, c).picked = true
      if (c.doneDay && c.closedAt === null) record(c.doneDay, c).done = true
      if (c.closedAt !== null) record(dayOf(new Date(c.closedAt)), c).closed = true
    }
    await tx.table('days').bulkPut([...records.values()])
  })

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

// Меняет обязательство и дописывает в журнал сегодняшнего дня, что с ним произошло
async function act(id: string, changes: (c: Commitment) => Partial<Commitment>, entry: (r: DayRecord, c: Commitment) => Partial<DayRecord>) {
  await db.transaction('rw', db.commitments, db.days, async () => {
    const c = (await db.commitments.get(id))!
    const day = today()
    const r = (await db.days.get(`${day} ${id}`)) ?? blankRecord(day, c, Date.now())
    await db.commitments.update(id, changes(c))
    await db.days.put({ ...r, title: c.title, ...entry(r, c) })
  })
}

// Взятое в «сегодня» больше не отложено
export const pick = (id: string) => act(id, () => ({ pickedDay: today(), deferral: null }), () => ({ picked: true, deferred: false }))
export const markDoneToday = (id: string) => act(id, () => ({ doneDay: today() }), () => ({ done: true }))
export const close = (id: string) => act(id, () => ({ closedAt: Date.now(), doneDay: today() }), () => ({ closed: true }))
export const reopen = (id: string) => act(id, () => ({ closedAt: null, doneDay: null }), () => ({ closed: false, done: false }))
// Отложенное уходит и из «сегодня»
export const defer = (id: string, deferral: Deferral) => act(id, () => ({ deferral, pickedDay: null }), (r) => ({ deferred: r.picked }))
export const resume = (id: string) => db.commitments.update(id, { deferral: null })
export const deleteCommitment = (id: string) => db.commitments.delete(id)

export const setStepDone = (id: string, stepId: string, done: boolean) =>
  act(
    id,
    (c) => ({ steps: c.steps.map((s) => (s.id === stepId ? { ...s, done } : s)) }),
    (r, c) => {
      const title = c.steps.find((s) => s.id === stepId)!.title
      return { steps: done ? [...r.steps, title] : r.steps.filter((t) => t !== title) }
    },
  )

// Строки дня, в которых что-то было: взятое в «сегодня» или сделанное
export const hasRecord = (r: DayRecord) => r.picked || r.done || r.closed || r.steps.length > 0

// Теги существуют, пока хотя бы одно открытое обязательство их носит
export const allTags = (commitments: Commitment[]) =>
  [...new Set(commitments.filter(isOpen).flatMap((c) => c.tags))].sort((a, b) => a.localeCompare(b, 'ru'))
