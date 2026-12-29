export type Entry = { id: string; words: string }

export const heardNow = (seen: ReadonlySet<string> | undefined, entries: Entry[]) => ({
  said: seen ? entries.filter(({ id }) => !seen.has(id)) : [],
  seen: new Set(entries.map(({ id }) => id)),
})
