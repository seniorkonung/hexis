import Dexie, { type EntityTable } from 'dexie'
import { addDays, dayOf, today } from './days'

// Шаг большого обязательства; шаги упорядочены внутри обязательства, а важность у них — от него
export type Step = { id: string; title: string; done: boolean }

// Отложенное не попадает в стопку; отложенное до даты возвращается в этот день.
// Причина необязательна — например, чего пользователь ждёт.
// Ждущее другое обязательство возвращается в день, когда то закрыли или удалили
export type Deferral = { until: string | null; reason: string; blockerId?: string }

// Уровень важности — грубое решение, общее для всех категорий
export type Level = 'burning' | 'important' | 'later'

export const LEVELS: [Level, string][] = [
  ['burning', 'Горит'],
  ['important', 'Важно'],
  ['later', 'Потом'],
]

export const levelLabel = (level: Level) => LEVELS.find(([l]) => l === level)![1]
export const levelIndex = (level: Level) => LEVELS.findIndex(([l]) => l === level)

// Категория обязательства, если пользователь её не выбрал
export const OTHER = 'прочее'

export type Commitment = {
  id: string
  title: string
  // Подробности к заголовку; пустые — подробностей нет
  details: string
  // Область жизни
  category: string
  level: Level
  // Место среди обязательств той же категории и уровня: меньше — важнее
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

export type CommitmentFields = Pick<Commitment, 'title' | 'details' | 'category' | 'level' | 'deadline'>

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

// Теги заменены одной категорией, порядок — уровнем и местом внутри категории и уровня.
// Все получают уровень «важно», поэтому прежний порядок внутри категории сохраняется
db.version(3)
  .stores({})
  .upgrade((tx) =>
    tx
      .table('commitments')
      .toCollection()
      .modify((c) => {
        c.category = c.tags[0] ?? OTHER
        c.level = 'important'
        delete c.tags
      }),
  )

export const byRank = (a: Commitment, b: Commitment) => a.rank - b.rank
export const isOpen = (c: Commitment) => c.closedAt === null
export const isDeferred = (c: Commitment, day: string) => c.deferral !== null && (c.deferral.until === null || c.deferral.until > day)
export const isWaiting = (c: Commitment) => c.deferral?.until === null && c.deferral.blockerId !== undefined
export const currentStep = (c: Commitment) => c.steps.find((s) => !s.done)
export const isInToday = (c: Commitment, day: string) => isOpen(c) && c.pickedDay === day && c.doneDay !== day
// Стопка выбора: всё, что можно сделать и ещё не взято сегодня
export const isAvailable = (c: Commitment, day: string) => isOpen(c) && !isDeferred(c, day) && c.pickedDay !== day && c.doneDay !== day
// Близкий срок подсвечивается за три дня, просроченный — тоже
export const isDeadlineNear = (c: Commitment, day: string) => c.deadline !== null && c.deadline <= addDays(day, 3)

export async function addCommitment(fields: CommitmentFields) {
  const id = crypto.randomUUID()
  await db.transaction('rw', db.commitments, async () => {
    // Пока пользователь не сравнил, новое стоит в конце своей клетки
    await db.commitments.add({
      id,
      ...fields,
      rank: await endOfCell(fields),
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

// Клетка — обязательства одной категории и одного уровня; попарно сравниваются только они
export const inCell = (c: Commitment, cell: Pick<Commitment, 'category' | 'level'>) => c.category === cell.category && c.level === cell.level

async function endOfCell(cell: Pick<Commitment, 'category' | 'level'>) {
  const ranks = (await db.commitments.toArray()).filter((c) => inCell(c, cell)).map((c) => c.rank)
  return Math.max(-1, ...ranks) + 1
}

// Перешедшее в другую клетку встаёт в её конец
export async function updateCommitment(id: string, changes: Partial<CommitmentFields & Pick<Commitment, 'steps'>>) {
  await db.transaction('rw', db.commitments, async () => {
    const c = (await db.commitments.get(id))!
    const cell = { category: changes.category ?? c.category, level: changes.level ?? c.level }
    const moved = !inCell(c, cell)
    await db.commitments.update(id, moved ? { ...changes, rank: await endOfCell(cell) } : changes)
  })
}

// Записывает порядок клетки целиком
export async function setCellOrder(ids: string[]) {
  await db.commitments.bulkUpdate(ids.map((key, rank) => ({ key, changes: { rank } })))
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
// Взятое по ошибке или передуманное не оставляет следа в дне
export const unpick = (id: string) => act(id, () => ({ pickedDay: null }), () => ({ picked: false, deferred: false }))
export const markDoneToday = (id: string) => act(id, () => ({ doneDay: today() }), () => ({ done: true }))
export async function close(id: string) {
  await act(id, () => ({ closedAt: Date.now(), doneDay: today() }), () => ({ closed: true }))
  await release(id)
}
export const reopen = (id: string) => act(id, () => ({ closedAt: null, doneDay: null }), () => ({ closed: false, done: false }))
// Отложенное уходит и из «сегодня»
export const defer = (id: string, deferral: Deferral) => act(id, () => ({ deferral, pickedDay: null }), (r) => ({ deferred: r.picked }))
export const resume = (id: string) => db.commitments.update(id, { deferral: null })
export async function deleteCommitment(id: string) {
  await release(id)
  await db.commitments.delete(id)
}

// Ждавшие обязательство возвращаются в стопку сегодня
async function release(id: string) {
  await db.transaction('rw', db.commitments, async () => {
    const blocker = (await db.commitments.get(id))!
    await db.commitments
      .filter((c) => c.deferral?.blockerId === id && c.deferral.until === null)
      .modify((c) => {
        c.deferral!.until = today()
        c.deferral!.reason ||= `ждало «${blocker.title}»`
      })
  })
}

// Что ждёт обязательство и ещё не дождалось
export const waitingFor = (all: Commitment[], id: string, day: string) =>
  all.filter((c) => isOpen(c) && c.deferral?.blockerId === id && isDeferred(c, day))

// Обязательства, которых можно ждать: открытые и не ждущие, прямо или по цепочке, это же обязательство.
// Так ожидания не замыкаются в круг
export function possibleBlockers(all: Commitment[], id: string) {
  const byId = new Map(all.map((c) => [c.id, c]))
  // Ожидание, которое ещё длится; дождавшиеся связи цепочку не продолжают
  const blockerOf = (c: Commitment | undefined) => (c?.deferral?.until === null ? c.deferral.blockerId : undefined)
  const waitsOn = (c: Commitment) => {
    for (let b = blockerOf(c); b; b = blockerOf(byId.get(b))) if (b === id) return true
    return false
  }
  return globalOrder(all).filter((c) => c.id !== id && !waitsOn(c))
}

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

// Категории существуют, пока в них есть хотя бы одно открытое обязательство
export const allCategories = (commitments: Commitment[]) =>
  [...new Set(commitments.filter(isOpen).map((c) => c.category))].sort((a, b) => a.localeCompare(b, 'ru'))

// Общий порядок: уровни по очереди, внутри уровня категории чередуются — первое из каждой, затем вторые.
// Между категориями ничего не сравнивается
export function globalOrder(commitments: Commitment[]) {
  const open = commitments.filter(isOpen)
  return LEVELS.flatMap(([level]) => {
    const cells = allCategories(open).map((category) => open.filter((c) => inCell(c, { category, level })).sort(byRank))
    const order: Commitment[] = []
    for (let i = 0; cells.some((cell) => i < cell.length); i++) for (const cell of cells) if (cell[i]) order.push(cell[i])
    return order
  })
}
