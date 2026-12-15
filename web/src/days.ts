// День — дата ГГГГ-ММ-ДД. Сутки начинаются в 3 часа ночи: повторение после полуночи — ещё прошедший день
const DAY_START_HOUR = 3

const pad = (n: number) => String(n).padStart(2, '0')
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function parseDay(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function today() {
  const now = new Date()
  return isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < DAY_START_HOUR ? 1 : 0)))
}

export function addDays(day: string, days: number) {
  const d = parseDay(day)
  return isoDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days))
}

export const formatDay = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('ru', options).format(parseDay(day))
