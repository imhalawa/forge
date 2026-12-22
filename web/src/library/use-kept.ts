import { useCallback, useState } from 'react'

export const useKept = <Value extends string>(key: string, first: Value, second: Value): [Value, () => void] => {
  const [value, setValue] = useState<Value>(() => (localStorage.getItem(key) === second ? second : first))
  const change = useCallback(() => setValue(before => {
    const after = before === first ? second : first
    localStorage.setItem(key, after)
    return after
  }), [key, first, second])
  return [value, change]
}

export const isTyping = (event: KeyboardEvent) => event.metaKey || event.ctrlKey || event.altKey || (event.target as Element).closest('textarea, input, [contenteditable]') !== null
