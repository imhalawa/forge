import { useAnyKey } from './use-any-key'

export const useSwitchKeys = (open: () => void) => {
  useAnyKey(event => {
    const isSwitch = event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.shiftKey
    if (!isSwitch || event.altKey) return
    event.preventDefault()
    open()
  })
}
