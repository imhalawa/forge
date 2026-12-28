import { useState } from 'react'

const PREFIX = 'forge-web-'

const read = <Value>(name: string, first: Value): Value => {
  try {
    const kept = localStorage.getItem(PREFIX + name)
    return kept === null ? first : (JSON.parse(kept) as Value)
  } catch {
    return first
  }
}

export const useKept = <Value>(name: string, first: Value) => {
  const [value, setValue] = useState(() => read(name, first))

  const keep = (next: Value) => {
    localStorage.setItem(PREFIX + name, JSON.stringify(next))
    setValue(next)
  }
  return [value, keep] as const
}
