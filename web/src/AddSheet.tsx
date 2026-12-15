import { useState } from 'react'
import { addEntry, type Kind } from './db'
import { EntryFields, PrimaryButton, Segmented, Sheet } from './ui'

export function AddSheet({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<Kind>('insight')
  const [draft, setDraft] = useState({ title: '', explanation: '' })

  const save = async () => {
    await addEntry(kind, draft.title.trim(), draft.explanation.trim())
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
      <div className="mt-6">
        <EntryFields {...draft} titlePlaceholder={kind === 'insight' ? 'Что вы поняли?' : 'Как вы живёте и поступаете?'} onChange={setDraft} />
      </div>
      <div className="mt-4">
        <PrimaryButton disabled={!draft.title.trim()} onClick={() => void save()}>
          Записать
        </PrimaryButton>
      </div>
    </Sheet>
  )
}
