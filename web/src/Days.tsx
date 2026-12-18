import { useLiveQuery } from 'dexie-react-hooks'
import { formatDay, today } from './days'
import { db, hasRecord, type DayRecord } from './db'
import { Label } from './ui'

// Прошедшие дни, от сегодняшнего назад: что было взято и чем закончилось
export function Days({ onClose }: { onClose: () => void }) {
  const records = useLiveQuery(() => db.days.toArray())
  if (!records) return null

  const day = today()
  const byDay = new Map<string, DayRecord[]>()
  for (const r of records.filter(hasRecord).sort((a, b) => b.day.localeCompare(a.day) || a.at - b.at)) {
    byDay.set(r.day, [...(byDay.get(r.day) ?? []), r])
  }

  return (
    <div className="fixed inset-0 z-15 animate-fade overflow-y-auto overscroll-contain bg-paper">
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-end justify-between pb-6">
          <h1 className="font-serif text-[2rem] leading-none">Дни</h1>
          <button type="button" onClick={onClose} className="-mr-2 p-2 text-sm text-muted active:opacity-60">
            Закрыть
          </button>
        </header>

        {byDay.size === 0 ? (
          <p className="mx-auto mt-16 max-w-72 text-center text-muted">Здесь появится, что вы брали в день и что сделали.</p>
        ) : (
          [...byDay].map(([d, rows]) => (
            <section key={d} className="mb-8">
              <Label>{d === day ? 'Сегодня' : formatDay(d, { weekday: 'long', day: 'numeric', month: 'long' })}</Label>
              <ul className="mt-2 divide-y divide-line">
                {rows.map((r) => (
                  <li key={r.id} className="py-3">
                    <p className="font-serif text-[17px] leading-snug">{r.title}</p>
                    <Outcome record={r} isToday={d === day} />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  )
}

function Outcome({ record: r, isToday }: { record: DayRecord; isToday: boolean }) {
  const parts = [...r.steps.map((s) => `шаг сделан: ${s}`), r.closed ? 'закрыто' : r.done && 'сделал'].filter(Boolean)
  if (parts.length > 0) return <p className="mt-1 text-[13px] text-muted">{parts.join(' · ')}</p>
  // Взято, но без итога: сегодня ещё в работе, в прошлом — не сделано
  return (
    <p className={`mt-1 text-[13px] ${isToday ? 'text-muted' : 'text-ember'}`}>{r.deferred ? 'отложено' : isToday ? 'в работе' : 'не сделано'}</p>
  )
}
