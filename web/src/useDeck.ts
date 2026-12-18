import { useState } from 'react'
import type { Commitment } from './db'
import { useHorizontalSwipe, type SwipeDirection } from './swipe'

// Стопка листается свайпом. Карточка, ушедшая из стопки, уступает место следующей
export function useDeck(items: Commitment[]) {
  const [position, setPosition] = useState<{ id: string; index: number } | null>(null)
  const [el, setEl] = useState<HTMLDivElement | null>(null)

  const found = position === null ? -1 : items.findIndex((c) => c.id === position.id)
  const index = items.length === 0 ? -1 : found >= 0 ? found : Math.min(position?.index ?? 0, items.length - 1)

  const go = (direction: SwipeDirection) => {
    const next = index + (direction === 'next' ? 1 : -1)
    if (!items[next]) return false
    setPosition({ id: items[next].id, index: next })
    return true
  }
  useHorizontalSwipe(el, go)

  return { current: items.at(index), index, count: items.length, go, setDeck: setEl }
}
