import { createContext, useContext, useEffect, useState } from 'react'

type Save = () => Promise<void>

// Черновики открытых редакторов одной панели. Главная кнопка панели сохраняет их все разом;
// панель, свёрнутая свайпом или нажатием на подложку, их отбрасывает
export const DraftsContext = createContext<Map<string, Save> | null>(null)

export function useDrafts() {
  const [drafts] = useState(() => new Map<string, Save>())
  const commit = async () => {
    await Promise.all([...drafts.values()].map((save) => save()))
  }
  return { drafts, commit }
}

// Регистрирует сохранение черновика редактора, пока редактор на экране
export function useDraft(key: string, save: Save) {
  const drafts = useContext(DraftsContext)!
  useEffect(() => {
    drafts.set(key, save)
  })
  useEffect(
    () => () => {
      drafts.delete(key)
    },
    [drafts, key],
  )
}
