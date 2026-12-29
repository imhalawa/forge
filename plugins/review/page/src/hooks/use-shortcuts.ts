import { useAnyKey } from '@imhalawa/forge-web/ui'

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
  })
}
