import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface } from '@fluentui/react-components'
import { DialogTitle } from '@fluentui/react-components'

import type { ReactNode } from 'react'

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
          <Button appearance="secondary" onClick={onClose}>Cancel</Button>
          {question?.other && (
            <Button
              appearance="secondary"
              onClick={() => {
                question.other?.run()
                onClose()
              }}
            >
              {question.other.label}
            </Button>
          )}
          <Button
            appearance="primary"
            onClick={() => {
              question?.run()
              onClose()
            }}
          >
            {question?.yes}
          </Button>
        </DialogActions>
      </DialogBody>
    </DialogSurface>
  </Dialog>
)
