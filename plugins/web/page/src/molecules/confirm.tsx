import { Dialog, DialogActions, DialogBody, DialogContent, DialogSurface } from '@fluentui/react-components'
import { DialogTitle } from '@fluentui/react-components'

import type { ReactNode } from 'react'

import { PressButton } from '../atoms/press-button'

type Choice = { label: string; run: () => void }

export type Question = {
  title: string
  text: string
  yes: string
  run: () => void
  about?: ReactNode
  other?: Choice
}

export const Confirm = ({ question, onClose }: { question?: Question; onClose: () => void }) => (
  <Dialog open={question !== undefined} onOpenChange={(_event, data) => { if (!data.open) onClose() }}>
    <DialogSurface>
      <DialogBody>
        <DialogTitle>{question?.title}</DialogTitle>
        <DialogContent className="question">
          {question?.about}
          <p className="lines-kept">{question?.text}</p>
        </DialogContent>
        <DialogActions>
          <PressButton onPress={onClose}>Cancel</PressButton>
          {question?.other && (
            <PressButton onPress={() => {
              question.other?.run()
              onClose()
            }}>
              {question.other.label}
            </PressButton>
          )}
          <PressButton isMain onPress={() => {
            question?.run()
            onClose()
          }}>
            {question?.yes}
          </PressButton>
        </DialogActions>
      </DialogBody>
    </DialogSurface>
  </Dialog>
)
