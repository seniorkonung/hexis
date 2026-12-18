import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { Deadline, Unlocks } from './Deck'
import { addDays, formatDay, today } from './days'
import { close, db, defer, deleteCommitment, isDeferred, isInToday, isOpen, isWaiting, levelLabel, possibleBlockers, reopen, resume, setStepDone, updateCommitment, waitingFor, type Commitment, type Step } from './db'
import { CategoryPicker, LevelPicker } from './Categories'
import { AutoTextarea, EntryFields, Explanation, Label, PrimaryButton, Sheet, TextButton } from './ui'

// Правка заголовка, подробностей, категории, уровня и срока сохраняется кнопкой «Готово»; панель, свёрнутая свайпом, её отбрасывает.
// Шаги и действия применяются сразу. Перешедшее в другую категорию или уровень сразу ищет там место
export function CommitmentSheet({ id, onRank, onClose }: { id: string; onRank: () => void; onClose: () => void }) {
  const all = useLiveQuery(() => db.commitments.toArray())
  const [draft, setDraft] = useState<Pick<Commitment, 'title' | 'details' | 'category' | 'level' | 'deadline'> | null>(null)
  const [deferring, setDeferring] = useState(false)
  const day = today()

  const c = all?.find((x) => x.id === id)
  if (!all || !c) return null
  const open = isOpen(c)

  const done = async () => {
    if (draft && draft.title.trim()) await updateCommitment(c.id, { ...draft, title: draft.title.trim(), details: draft.details.trim() })
    if (draft && (draft.category !== c.category || draft.level !== c.level)) onRank()
    onClose()
  }
  const remove = async () => {
    if (!confirm('Удалить обязательство насовсем?')) return
    onClose()
    await deleteCommitment(c.id)
  }

  const status = !open
    ? `Выполнено ${new Date(c.closedAt!).toLocaleDateString('ru', { day: 'numeric', month: 'long' })}`
    : isDeferred(c, day)
      ? isWaiting(c)
        ? `Ждёт «${all.find((b) => b.id === c.deferral!.blockerId)?.title}»`
        : c.deferral!.until
        ? `Отложено до ${formatDay(c.deferral!.until, { day: 'numeric', month: 'long' })}`
        : 'Отложено'
      : isInToday(c, day)
        ? 'В сегодня'
        : 'Обязательство'

  return (
    <>
      <Sheet onClose={onClose}>
        <div className="flex items-center justify-between">
          <Label>{status}</Label>
          <TextButton className="-my-2 font-medium text-ink!" onClick={() => void done()}>
            Готово
          </TextButton>
        </div>

        {draft ? (
          <div className="mt-3">
            <EntryFields title={draft.title} explanation={draft.details} titlePlaceholder="Что вы должны сделать?" onChange={(v) => setDraft({ ...draft, title: v.title, details: v.explanation })} />
            <div className="mt-3">
              <CategoryPicker value={draft.category} onChange={(category) => setDraft({ ...draft, category })} />
            </div>
            <div className="mt-4">
              <LevelPicker value={draft.level} onChange={(level) => setDraft({ ...draft, level })} />
            </div>
            <DeadlineField value={draft.deadline} onChange={(deadline) => setDraft({ ...draft, deadline })} />
          </div>
        ) : (
          <div onClick={() => setDraft({ title: c.title, details: c.details, category: c.category, level: c.level, deadline: c.deadline })} className="mt-3">
            <p className="font-serif text-2xl leading-[1.3] whitespace-pre-wrap">{c.title}</p>
            {c.details && <Explanation text={c.details} className="mt-4" />}
            <p className="mt-4 flex justify-between gap-4 text-sm text-muted">
              <span>
                {c.category} · {levelLabel(c.level).toLowerCase()}
              </span>
              <Deadline commitment={c} day={day} />
            </p>
          </div>
        )}

        {c.deferral?.reason && (
          <p className="mt-4 rounded-2xl bg-paper p-4 text-[15px]">
            {isDeferred(c, day) ? 'Отложено' : 'Было отложено'}: {c.deferral.reason}
          </p>
        )}

        <Unlocks commitment={c} unlocks={waitingFor(all, c.id, day)} className="mt-4" />

        {open && (
          <div className="mt-6 flex flex-wrap gap-2">
            <Chip onClick={onRank}>Переставить</Chip>
            {isDeferred(c, day) ? <Chip onClick={() => void resume(c.id)}>Вернуть из отложенных</Chip> : <Chip onClick={() => setDeferring(true)}>Отложить</Chip>}
          </div>
        )}

        <Label className="mt-9 mb-3">Шаги</Label>
        <Steps commitment={c} />

        <div className="mt-9 space-y-1 border-t border-line pt-4">
          {open ? (
            <TextButton onClick={() => void close(c.id).then(onClose)}>Закрыть — выполнено насовсем</TextButton>
          ) : (
            <TextButton onClick={() => void reopen(c.id)}>Вернуть в работу</TextButton>
          )}
          <div>
            <TextButton className="text-ember!" onClick={() => void remove()}>
              Удалить
            </TextButton>
          </div>
        </div>
      </Sheet>

      {deferring && <DeferSheet commitment={c} blockers={possibleBlockers(all, c.id)} onClose={() => setDeferring(false)} />}
    </>
  )
}

// Шаги по порядку; первый несделанный — то, что показывает карточка
function Steps({ commitment: c }: { commitment: Commitment }) {
  const [title, setTitle] = useState('')
  const save = (steps: Step[]) => void updateCommitment(c.id, { steps })
  const add = () => {
    if (!title.trim()) return
    save([...c.steps, { id: crypto.randomUUID(), title: title.trim(), done: false }])
    setTitle('')
  }

  return (
    <div className="space-y-1">
      {c.steps.map((s) => (
        <div key={s.id} className="flex items-start gap-3 py-1.5">
          <button
            type="button"
            aria-label={s.done ? 'Шаг не сделан' : 'Шаг сделан'}
            onClick={() => void setStepDone(c.id, s.id, !s.done)}
            className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border ${s.done ? 'border-ink bg-ink text-paper' : 'border-line'}`}
          >
            {s.done && (
              <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            )}
          </button>
          <p className={`flex-1 font-serif text-[17px] leading-snug ${s.done ? 'text-muted line-through' : ''}`}>{s.title}</p>
          <button type="button" aria-label="Удалить шаг" onClick={() => save(c.steps.filter((x) => x.id !== s.id))} className="px-1 text-muted active:opacity-60">
            ×
          </button>
        </div>
      ))}
      <input
        value={title}
        enterKeyHint="done"
        placeholder={c.steps.length === 0 ? 'Не сделать за один заход? Разбейте на шаги' : '+ Шаг'}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={add}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          add()
        }}
        className="w-full bg-transparent py-2 font-serif text-[17px] outline-none placeholder:text-muted/60"
      />
    </div>
  )
}

export function DeadlineField({ value, onChange }: { value: string | null; onChange: (value: string | null) => void }) {
  return (
    <label className="mt-4 flex items-center justify-between gap-3 text-sm text-muted">
      Срок
      <span className="flex items-center gap-2">
        <input type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} className="rounded-full border border-line bg-card px-3 py-1.5 text-ink" />
        {value && (
          <button type="button" aria-label="Без срока" onClick={() => onChange(null)} className="px-1 active:opacity-60">
            ×
          </button>
        )}
      </span>
    </label>
  )
}

// Отложить бессрочно, до даты или до закрытия другого обязательства; тогда обязательство вернётся в стопку
function DeferSheet({ commitment: c, blockers, onClose }: { commitment: Commitment; blockers: Commitment[]; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const [until, setUntil] = useState<string | null>(null)
  const [blockerId, setBlockerId] = useState('')

  return (
    <Sheet onClose={onClose}>
      <Label>Отложить</Label>
      <p className="mt-2 line-clamp-2 font-serif text-muted">{c.title}</p>
      <AutoTextarea
        autoFocus
        value={reason}
        placeholder="Причина — необязательно. Например, чего вы ждёте"
        onChange={(e) => setReason(e.target.value)}
        className="mt-5 min-h-[2lh] w-full bg-transparent font-serif text-[17px] leading-relaxed outline-none"
      />
      {blockers.length > 0 && (
        <label className="mt-4 flex items-center justify-between gap-3 text-sm text-muted">
          Ждёт
          <select
            value={blockerId}
            onChange={(e) => setBlockerId(e.target.value)}
            className="max-w-[70%] truncate rounded-full border border-line bg-card px-3 py-1.5 text-ink"
          >
            <option value="">ничего</option>
            {blockers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className={`mt-4 flex items-center justify-between gap-3 text-sm text-muted ${blockerId ? 'hidden' : ''}`}>
        Вернуть
        <input
          type="date"
          min={addDays(today(), 1)}
          value={until ?? ''}
          onChange={(e) => setUntil(e.target.value || null)}
          className="rounded-full border border-line bg-card px-3 py-1.5 text-ink"
        />
      </label>
      <p className="mt-2 text-right text-[13px] text-muted">
        {blockerId ? 'Вернётся, когда то обязательство закроете' : until ? '' : 'Без даты — бессрочно, вернёте сами'}
      </p>
      <div className="mt-6">
        <PrimaryButton onClick={() => void defer(c.id, blockerId ? { until: null, reason: reason.trim(), blockerId } : { until, reason: reason.trim() }).then(onClose)}>Отложить</PrimaryButton>
      </div>
    </Sheet>
  )
}

function Chip({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="rounded-full border border-line px-4 py-2 text-sm transition active:scale-[0.97]">
      {children}
    </button>
  )
}
