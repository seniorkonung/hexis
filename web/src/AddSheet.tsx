import { useState } from 'react'
import { addEntry, type Kind } from './db'
import { TagPicker } from './Tags'
import { EntryFields, PrimaryButton, Segmented, Sheet } from './ui'

export function AddSheet({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<Kind>('precept')
  const [draft, setDraft] = useState({ title: '', explanation: '' })
  const [tags, setTags] = useState<string[]>([])

  const save = async () => {
    await addEntry(kind, draft.title.trim(), draft.explanation.trim(), tags)
    onClose()
  }

  return (
    <Sheet onClose={onClose}>
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          ['precept', 'Наставление'],
          ['principle', 'Пункт кодекса'],
        ]}
      />
      <div className="mt-6">
        <EntryFields {...draft} titlePlaceholder={kind === 'precept' ? 'Что вы поняли?' : 'Как вы живёте и поступаете?'} onChange={setDraft} />
      </div>
      <div className="mt-4">
        <TagPicker value={tags} onChange={setTags} />
      </div>
      <div className="mt-6">
        <PrimaryButton disabled={!draft.title.trim()} onClick={() => void save()}>
          Записать
        </PrimaryButton>
      </div>
    </Sheet>
  )
}
