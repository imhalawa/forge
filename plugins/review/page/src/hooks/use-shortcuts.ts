import { useAnyKey, withCommandKey } from '@imhalawa/forge-web/ui'

const LISTED = [
  { keys: 'a', label: 'Ask an agent to review' },
  { keys: 'c', label: 'Comment on the selected text' },
  { keys: 'j', label: 'Next change' },
  { keys: 'k', label: 'Previous change' },
  { keys: 'n', label: 'Next file' },
  { keys: 'p', label: 'Previous file' },
  { keys: 's', label: 'Mark the file as reviewed' },
  { keys: 'v', label: 'One or two columns' },
  { keys: 'f', label: 'Full page' },
  { keys: 'z', label: 'Zen mode' },
  { keys: withCommandKey('Enter'), label: 'Send your comments' },
]

export const useShortcuts = (shortcuts: Record<string, () => void>) => {
  useAnyKey(event => {
    const field = (event.target as Element).closest('textarea, input')
    const isTyping = field !== null && !field.matches('.inputarea, .ime-text-area')
    if (isTyping || event.altKey) return

    const isSend = event.key === 'Enter' && (event.metaKey || event.ctrlKey)
    const isModified = event.metaKey || event.ctrlKey
    if (isModified && !isSend) return

    const run = shortcuts[isSend ? 'send' : event.key]
    if (!run) return
    event.preventDefault()
    run()
  }, LISTED)
}
