export const createTexts = () => {
  const texts = new Map<string, string>()
  const running = new Set<string>()
  const listeners = new Set<() => void>()

  const keep = (key: string, text: string): void => {
    if (text) texts.set(key, text)
    else texts.delete(key)
    for (const listener of listeners) listener()
  }

  return {
    keep,
    of: (key: string): string => texts.get(key) ?? '',
    hasAny: (): boolean => [...texts.values()].some(text => text.trim() !== ''),
    sent: (key: string, sentText: string): void => {
      if (texts.get(key)?.trim() === sentText) keep(key, '')
    },
    once: async (key: string, run: () => Promise<void>): Promise<void> => {
      if (running.has(key)) return
      running.add(key)
      await run().finally(() => running.delete(key))
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}

export const replyTexts = createTexts()
export const draftTexts = createTexts()
