import { useState } from 'react'
import { DeadlineField } from './CommitmentSheet'
import { CategoryPicker, LevelPicker } from './Categories'
import { addCommitment, OTHER, type Level } from './db'
import { EntryFields, PrimaryButton, Sheet } from './ui'

// Записанное сразу встаёт в порядок своей категории и уровня через сравнения
export function AddSheet({ onAdded, onClose }: { onAdded: (id: string) => void; onClose: () => void }) {
  const [draft, setDraft] = useState({ title: '', explanation: '' })
  const [category, setCategory] = useState(OTHER)
  const [level, setLevel] = useState<Level>('important')
  const [deadline, setDeadline] = useState<string | null>(null)

  const save = async () => {
    const id = await addCommitment({ title: draft.title.trim(), details: draft.explanation.trim(), category, level, deadline })
    onAdded(id)
  }

  return (
    <Sheet onClose={onClose}>
      <EntryFields {...draft} titlePlaceholder="Что вы должны сделать?" onChange={setDraft} />
      <div className="mt-4">
        <CategoryPicker value={category} onChange={setCategory} />
      </div>
      <div className="mt-4">
        <LevelPicker value={level} onChange={setLevel} />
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
