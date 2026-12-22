import { Button, Popover, PopoverSurface, PopoverTrigger } from '@fluentui/react-components'
import { KeyboardRegular } from '@fluentui/react-icons'

const SHORTCUTS = [
  ['n', 'Next file'], ['p', 'Previous file'], ['s', 'Stage and go to the next file'], ['c', 'Comment on the selected text'], ['Enter', 'Save the comment'],
  ['Shift Enter', 'New line in a comment'], ['Esc', 'Close an empty comment'], ['Ctrl Enter', 'Send every comment, also ⌘ Enter'], ['a', 'Approve'], ['g', 'File names or folders'], ['v', 'One column or side by side'],
  ['e', 'Open in the editor'], ['z', 'Zen mode'], ['?', 'This list'],
] as const

export const Shortcuts = ({ isOpen, onOpen }: { isOpen: boolean; onOpen: (isOpen: boolean) => void }) => (
  <Popover open={isOpen} onOpenChange={(_event, data) => onOpen(data.open)} positioning={{ position: 'below', align: 'end', offset: 8 }} trapFocus>
    <PopoverTrigger disableButtonEnhancement><Button size="small" appearance="subtle" icon={<KeyboardRegular />} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" /></PopoverTrigger>
    <PopoverSurface aria-label="Keyboard shortcuts" tabIndex={-1}>
      <dl className="shortcuts">{SHORTCUTS.map(([keys, does]) => <div key={keys}><dt>{keys.split(' ').map(key => <kbd key={key}>{key}</kbd>)}</dt><dd>{does}</dd></div>)}</dl>
    </PopoverSurface>
  </Popover>
)
