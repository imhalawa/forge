import {
  Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Switch,
} from '@fluentui/react-components'
import { KeyboardRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { IconButton } from '../atoms/press-button'
import { withCommandKey } from '../domain/keys'
import { type Shortcut, shortcutsNow, SINGLE_KEYS } from '../domain/shortcuts'
import { useAnyKey } from '../hooks/use-any-key'
import { useKept } from '../hooks/use-kept'

const ALWAYS: Shortcut[] = [
  { keys: withCommandKey('K'), label: 'Find, switch or start work' },
  { keys: 'Escape', label: 'Leave full page or zen mode' },
  { keys: '?', label: 'List the shortcuts' },
]

export const Shortcuts = () => {
  const [shown, setShown] = useState<Shortcut[]>()
  const [isSingle, setIsSingle] = useKept(SINGLE_KEYS, true)
  const open = () => setShown([...ALWAYS, ...shortcutsNow()])

  useAnyKey(event => {
    const isTyping = (event.target as Element).closest('textarea:not(.inputarea, .ime-text-area), input') !== null
    if (event.key === '?' && !isTyping) open()
  })

  return (
    <>
      <IconButton icon={<KeyboardRegular />} label="Keyboard shortcuts" onPress={open} />
      <Dialog open={shown !== undefined} onOpenChange={() => setShown(undefined)}>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
            <DialogContent className="shortcuts">
              <Switch label="Single-key shortcuts" checked={isSingle}
                onChange={(_, data) => setIsSingle(data.checked)} />
              <dl>
                {shown?.map(({ keys, label }) => (
                  <div key={`${keys} ${label}`}><dt><kbd>{keys}</kbd></dt><dd>{label}</dd></div>
                ))}
              </dl>
            </DialogContent>
            <DialogActions>
              <Button appearance="primary" onClick={() => setShown(undefined)}>Close</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </>
  )
}
