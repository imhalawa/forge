const isMac = navigator.platform.startsWith('Mac')

export const withCommandKey = (key: string): string => `${isMac ? '⌘' : 'Ctrl'} ${key}`

type Pressed = { key: string; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; isComposing: boolean }

// Shift with Enter is left to the field, which breaks the line itself.
export const chatKey = ({ key, metaKey, ctrlKey, shiftKey, isComposing }: Pressed): 'send' | 'break' | undefined => {
  if (key !== 'Enter' || shiftKey || isComposing) return undefined
  return metaKey || ctrlKey ? 'break' : 'send'
}
