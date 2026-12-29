export const createStore = <Value>() => {
  const values = new Map<string, Value>()
  const listeners = new Set<() => void>()
  return {
    set: (key: string, value: Value | undefined): void => {
      if (values.get(key) === value) return
      if (value === undefined) values.delete(key)
      else values.set(key, value)
      for (const listener of listeners) listener()
    },
    get: (key: string): Value | undefined => values.get(key),
    clear: (): void => values.clear(),
    all: (): Value[] => [...values.values()],
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
