import { useState } from 'react'
import { DeadlineField } from './CommitmentSheet'
import { addCommitment } from './db'
import { TagPicker } from './Tags'
import { EntryFields, PrimaryButton, Sheet } from './ui'

// Записанное сразу встаёт в порядок через сравнения
export function AddSheet({ onAdded, onClose }: { onAdded: (id: string) => void; onClose: () => void }) {
  const [draft, setDraft] = useState({ title: '', explanation: '' })
  const [tags, setTags] = useState<string[]>([])
  const [deadline, setDeadline] = useState<string | null>(null)

  const save = async () => {
    const id = await addCommitment({ title: draft.title.trim(), details: draft.explanation.trim(), tags, deadline })
    onAdded(id)
  }

  return (
    <Sheet onClose={onClose}>
      <EntryFields {...draft} titlePlaceholder="Что вы должны сделать?" onChange={setDraft} />
      <div className="mt-4">
        <TagPicker value={tags} onChange={setTags} />
      </div>
      <DeadlineField value={deadline} onChange={setDeadline} />
      <div className="mt-6">
        <PrimaryButton disabled={!draft.title.trim()} onClick={() => void save()}>
          Записать
        </PrimaryButton>
      </div>
    </Sheet>
  )
}
