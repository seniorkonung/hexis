import { useEffect, useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode, type RefObject, type TextareaHTMLAttributes } from 'react'
import type { Entry, LessonText } from './db'

// Нижняя панель на подложке; нажатие на подложку закрывает её. Вложенную панель рисуют рядом, а не внутри:
// нажатие на её подложку не должно закрывать и эту
export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const backdrop = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useSwipeDown(panel, backdrop, onClose)

  return (
    <div ref={backdrop} className="fixed inset-0 z-20 flex animate-fade flex-col justify-end bg-black/30" onClick={onClose}>
      <div
        ref={panel}
        className="mx-auto flex max-h-[92dvh] w-full max-w-xl animate-slide-up flex-col overflow-y-auto overscroll-contain rounded-t-[28px] bg-card pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex justify-center bg-card pt-2.5 pb-3">
          <span className="h-1 w-9 rounded-full bg-line" />
        </div>
        <div className="px-6">{children}</div>
      </div>
    </div>
  )
}

// Панель утягивается вниз пальцем за любое место. Прокрученное содержимое сначала листается к началу,
// и только от самого верха жест тянет панель. Отпущенная ниже четверти высоты или брошенная вниз — закрывается
function useSwipeDown(panelRef: RefObject<HTMLDivElement | null>, backdropRef: RefObject<HTMLDivElement | null>, onClose: () => void) {
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    const panel = panelRef.current!
    const backdrop = backdropRef.current!
    let startY = 0
    // Где палец был, когда панель начала тянуться; null — панель не тянется
    let base: number | null = null
    let lastY = 0
    let lastTime = 0
    let velocity = 0

    const place = (offset: number) => {
      panel.style.transform = offset > 0 ? `translateY(${offset}px)` : ''
      backdrop.style.opacity = String(1 - Math.min(1, offset / panel.offsetHeight))
    }
    const settle = (from: number, to: number) => {
      const options = { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }
      panel.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }], options)
      const fade = backdrop.animate([{ opacity: backdrop.style.opacity }, { opacity: to > 0 ? 0 : 1 }], options)
      place(to)
      return fade.finished
    }

    const onStart = (e: TouchEvent) => {
      startY = lastY = e.touches[0].clientY
      lastTime = e.timeStamp
      base = null
      velocity = 0
    }
    const onMove = (e: TouchEvent) => {
      const y = e.touches[0].clientY
      if (base === null) {
        if (y <= startY || panel.scrollTop > 0) return
        base = y
      }
      e.preventDefault()
      velocity = (y - lastY) / Math.max(1, e.timeStamp - lastTime)
      lastY = y
      lastTime = e.timeStamp
      place(Math.max(0, y - base))
    }
    const onEnd = (e: TouchEvent) => {
      if (base === null) return
      // Палец остановился перед тем, как отпустить: это не бросок
      if (e.timeStamp - lastTime > 100) velocity = 0
      const offset = Math.max(0, lastY - base)
      base = null
      if (offset > panel.offsetHeight / 4 || velocity > 0.5) void settle(offset, panel.offsetHeight).then(() => close.current())
      else void settle(offset, 0)
    }

    panel.addEventListener('touchstart', onStart, { passive: true })
    panel.addEventListener('touchmove', onMove, { passive: false })
    panel.addEventListener('touchend', onEnd)
    panel.addEventListener('touchcancel', onEnd)
    return () => {
      panel.removeEventListener('touchstart', onStart)
      panel.removeEventListener('touchmove', onMove)
      panel.removeEventListener('touchend', onEnd)
      panel.removeEventListener('touchcancel', onEnd)
    }
  }, [panelRef, backdropRef])
}

export function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`text-[11px] font-medium tracking-[0.16em] text-muted uppercase ${className}`}>{children}</p>
}

// «Пункт 4» или «Наставление», с пометкой фокуса
export function EntryLabel({ entry, number }: { entry: Entry; number: number | undefined }) {
  return (
    <Label>
      {entry.kind === 'principle' ? `Пункт ${number}` : 'Наставление'}
      {entry.focus && <span className="text-ember"> · в фокусе</span>}
    </Label>
  )
}

// Разъяснение к заголовку записи
export function Explanation({ text, className = '' }: { text: string; className?: string }) {
  return <p className={`font-serif text-[17px] leading-relaxed whitespace-pre-wrap text-ink/80 ${className}`}>{text}</p>
}

// Заголовок и необязательное разъяснение; в разъяснение вставляют длинные участки текста
export function EntryFields({
  title,
  explanation,
  titlePlaceholder,
  onChange,
}: {
  title: string
  explanation: string
  titlePlaceholder: string
  onChange: (value: { title: string; explanation: string }) => void
}) {
  return (
    <>
      <AutoTextarea
        autoFocus
        value={title}
        placeholder={titlePlaceholder}
        onChange={(e) => onChange({ title: e.target.value, explanation })}
        className="w-full bg-transparent font-serif text-2xl leading-[1.3] outline-none"
      />
      <AutoTextarea
        value={explanation}
        placeholder="Разъяснение — необязательно"
        onChange={(e) => onChange({ title, explanation: e.target.value })}
        className="mt-3 min-h-[3lh] w-full bg-transparent font-serif text-[17px] leading-relaxed outline-none"
      />
    </>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: [T, ReactNode][]
  onChange: (value: T) => void
}) {
  return (
    <div className="flex rounded-full bg-ink/5 p-1">
      {options.map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          className={`flex-1 rounded-full px-4 py-2 text-sm transition-colors ${
            value === key ? 'bg-card text-ink shadow-sm' : 'text-muted'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export function PrimaryButton({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className="w-full rounded-2xl bg-ink py-4 text-[15px] font-medium text-paper transition active:scale-[0.99] disabled:opacity-30"
    >
      {children}
    </button>
  )
}

export function TextButton({ children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...props} className={`py-2 text-sm text-muted transition active:opacity-60 disabled:opacity-30 ${className}`}>
      {children}
    </button>
  )
}

// Урок «если — то» для чтения
export function LessonView({ lesson, onClick }: { lesson: LessonText; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={`space-y-1.5 font-serif text-[17px] leading-snug ${onClick ? 'cursor-pointer' : ''}`}>
      <p>
        <Keyword>Если</Keyword> {lesson.if}
      </p>
      <p>
        <Keyword>то</Keyword> {lesson.then}
      </p>
    </div>
  )
}

function Keyword({ children }: { children: ReactNode }) {
  return <span className="mr-1 font-sans text-[11px] font-medium tracking-[0.16em] text-ember uppercase">{children}</span>
}


export function LessonFields({ value, onChange }: { value: LessonText; onChange: (value: LessonText) => void }) {
  return (
    <div className="divide-y divide-line rounded-2xl border border-line">
      <LessonField keyword="Если" placeholder="случается…" value={value.if} onChange={(v) => onChange({ ...value, if: v })} />
      <LessonField keyword="То" placeholder="я поступаю…" value={value.then} onChange={(v) => onChange({ ...value, then: v })} />
    </div>
  )
}

function LessonField({ keyword, placeholder, value, onChange }: { keyword: string; placeholder: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-baseline gap-3 px-4 py-3">
      <Keyword>{keyword}</Keyword>
      <AutoTextarea
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[2lh] flex-1 bg-transparent font-serif text-[17px] leading-snug outline-none"
      />
    </label>
  )
}

// Поле, которое растёт по тексту без прокрутки. Высота пересчитывается при вводе,
// при смене ширины и после загрузки шрифта: все три меняют число строк
function AutoTextarea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    const el = ref.current!
    let width = 0
    const fit = () => {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
    fit()
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      fit()
    })
    observer.observe(el)
    void document.fonts.ready.then(fit)
    return () => observer.disconnect()
  }, [props.value])

  return <textarea rows={1} {...props} ref={ref} className={`resize-none overflow-hidden ${className}`} />
}

// Шаг по стопке: назад к пройденным или вперёд, пропуская без оценки
export function Step({ direction, disabled, onClick }: { direction: 'prev' | 'next'; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={direction === 'prev' ? 'Предыдущая карточка' : 'Следующая карточка'}
      disabled={disabled}
      onClick={onClick}
      className="p-2 transition active:opacity-60 disabled:opacity-25"
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={direction === 'prev' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
      </svg>
    </button>
  )
}
