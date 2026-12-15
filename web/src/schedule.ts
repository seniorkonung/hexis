import { addDays } from './days'
import type { Entry, Rating } from './db'

// Потолок интервала: даже ненужная карточка возвращается хотя бы раз в месяц,
// чтобы редкие, но важные пункты не пропадали
const MAX_INTERVAL = 30

// После стольких оценок «не понадобилось» подряд приложение предлагает отсеять карточку
export const SIFT_STREAK = 4

// Интервал определяется пользой: нужная карточка показывается чаще, ненужная уходит всё дальше
function nextInterval(interval: number, rating: Rating) {
  switch (rating) {
    case 'idle':
      return Math.min(interval * 2, MAX_INTERVAL)
    case 'useful':
      return interval
    case 'vital':
      return Math.max(1, Math.floor(interval / 2))
    case 'violated':
      return 1
  }
}

export function schedule(entry: Entry, rating: Rating, day: string): Pick<Entry, 'interval' | 'due' | 'idleStreak' | 'lastRated'> {
  const interval = nextInterval(entry.interval, rating)
  return {
    interval,
    due: addDays(day, interval),
    idleStreak: rating === 'idle' ? entry.idleStreak + 1 : 0,
    lastRated: day,
  }
}

export const isDue = (entry: Entry, day: string) => entry.due <= day || (entry.focus && entry.lastRated !== day)

export const isSiftCandidate = (entry: Entry) => entry.idleStreak >= SIFT_STREAK

// Пункты в фокусе первыми, затем — кто дольше ждёт
export function reviewOrder(a: Entry, b: Entry) {
  return Number(b.focus) - Number(a.focus) || a.due.localeCompare(b.due) || a.createdAt - b.createdAt
}

// Номера пунктов кодекса по порядку записи, как главы «Энхиридиона»
export function principleNumbers(entries: Entry[]) {
  const principles = entries.filter((e) => e.kind === 'principle').sort((a, b) => a.createdAt - b.createdAt)
  return new Map(principles.map((e, i) => [e.id, i + 1]))
}
