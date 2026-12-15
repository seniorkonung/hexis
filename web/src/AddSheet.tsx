import { useState } from 'react'
import { addEntry, type Kind } from './db'
import { PrimaryButton, Segmented, Sheet } from './ui'

export function AddSheet({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<Kind>('insight')
  const [text, setText] = useState('')

  const save = async () => {
    await addEntry(kind, text.trim())
    onClose()
  }

  return (
    <Sheet onClose={onClose}>
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          ['insight', 'Инсайт'],
          ['principle', 'Пункт кодекса'],
        ]}
      />
      <textarea
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={kind === 'insight' ? 'Что вы поняли?' : 'Как вы живёте и поступаете?'}
        className="field-sizing-content mt-6 min-h-[5lh] w-full resize-none bg-transparent font-serif text-2xl leading-[1.3] outline-none"
      />
      <div className="mt-4">
        <PrimaryButton disabled={!text.trim()} onClick={() => void save()}>
          Записать
        </PrimaryButton>
      </div>
    </Sheet>
  )
}
