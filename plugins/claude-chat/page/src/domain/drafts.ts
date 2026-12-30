export const createDrafts = () => {
  const held = new Map<string, string>()
  const listeners = new Set<() => void>()
  const of = (address: string): string => held.get(address) ?? ''
  return {
    of,
    change: (address: string, next: (before: string) => string): void => {
      const text = next(of(address))
      if (text === of(address)) return
      held.set(address, text)
      for (const listener of listeners) listener()
    },
    hasUnsent: (): boolean => [...held.values()].some(text => text.trim() !== ''),
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
