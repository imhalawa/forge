import { useEffect } from 'react'

export const useShortcuts = (shortcuts: Record<string, () => void>) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isTyping = (event.target as Element).closest('textarea, input') !== null
      if (isTyping || event.altKey) return

      const isSend = event.key === 'Enter' && (event.metaKey || event.ctrlKey)
      const isModified = event.metaKey || event.ctrlKey
      if (isModified && !isSend) return

      const run = shortcuts[isSend ? 'send' : event.key]
      if (!run) return
      event.preventDefault()
      run()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [shortcuts])
}
