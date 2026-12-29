type Pressed = { key: string; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; isComposing: boolean }

export const chatKey = ({ key, metaKey, ctrlKey, shiftKey, isComposing }: Pressed): 'send' | 'break' | undefined => {
  if (key !== 'Enter' || shiftKey || isComposing) return undefined
  return metaKey || ctrlKey ? 'break' : 'send'
}
