export const allOf = (kept: string[], ids: string[]): string[] => [...kept, ...ids.filter(id => !kept.includes(id))]

export const placed = (all: string[], id: string, target?: string): string[] => {
  if (!target || target === id || !all.includes(id)) return all
  const isAfter = all.indexOf(id) < all.indexOf(target)
  const rest = all.filter(one => one !== id)
  return rest.toSpliced(rest.indexOf(target) + (isAfter ? 1 : 0), 0, id)
}

export const stepped = (all: string[], shown: string[], id: string, by: -1 | 1): string[] =>
  placed(all, id, shown[shown.indexOf(id) + by])
