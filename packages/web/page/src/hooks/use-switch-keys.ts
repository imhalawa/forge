import { useEffect } from 'react'

export const useSwitchKeys = (open: () => void) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isSwitch = event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.shiftKey
      if (!isSwitch || event.altKey) return
      event.preventDefault()
      open()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])
}
