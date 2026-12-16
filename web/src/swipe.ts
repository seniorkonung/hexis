import { useEffect, useRef } from 'react'

export type SwipeDirection = 'next' | 'prev'

// Горизонтальный свайп: элемент едет за пальцем, отпущенный дальше порога — листает.
// Вертикальный жест остаётся прокрутке страницы
// Элемент передаётся из колбэк-рефа: он появляется не сразу, а только когда загрузятся данные
export function useHorizontalSwipe(el: HTMLElement | null, onSwipe: (direction: SwipeDirection) => boolean) {
  const handler = useRef(onSwipe)
  useEffect(() => {
    handler.current = onSwipe
  })

  useEffect(() => {
    if (!el) return
    let x0 = 0
    let y0 = 0
    let dx = 0
    // Направление жеста решается по первым миллиметрам: true — горизонтальный, null — ещё не ясно
    let horizontal: boolean | null = null

    const onStart = (e: TouchEvent) => {
      x0 = e.touches[0].clientX
      y0 = e.touches[0].clientY
      dx = 0
      horizontal = null
    }
    const onMove = (e: TouchEvent) => {
      const x = e.touches[0].clientX - x0
      const y = e.touches[0].clientY - y0
      if (horizontal === null) {
        if (Math.abs(x) < 8 && Math.abs(y) < 8) return
        horizontal = Math.abs(x) > Math.abs(y)
      }
      if (!horizontal) return
      e.preventDefault()
      dx = x
      el.style.transition = 'none'
      el.style.transform = `translateX(${dx}px) rotate(${dx / 60}deg)`
    }
    const onEnd = () => {
      if (!horizontal) return
      horizontal = null
      // Обработчик отвечает, перелистнул ли он; если некуда — элемент возвращается на место
      const turned = Math.abs(dx) > 70 && handler.current(dx < 0 ? 'next' : 'prev')
      el.style.transition = turned ? 'none' : 'transform 0.2s ease-out'
      el.style.transform = ''
    }

    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onEnd)
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onEnd)
    }
  }, [el])
}
