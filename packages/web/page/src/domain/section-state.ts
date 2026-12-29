export type SectionState = {
  order: string[]
  collapsed: string[]
  hidden: string[]
  sizes: Record<string, number>
}

export const NO_SECTION_STATE: SectionState = { order: [], collapsed: [], hidden: [], sizes: {} }

export const arranged = (keys: string[], { order, hidden }: SectionState) => {
  const known = order.filter(key => keys.includes(key))
  const all = [...known, ...keys.filter(key => !known.includes(key))]
  return { shown: all.filter(key => !hidden.includes(key)), all }
}

export const moved = (all: string[], key: string, to: number): string[] => {
  const rest = all.filter(one => one !== key)
  const at = Math.max(0, Math.min(rest.length, to))
  return [...rest.slice(0, at), key, ...rest.slice(at)]
}

export const resized = (heights: number[], at: number, delta: number, header: number): number[] => {
  const above = heights[at] ?? header
  const below = heights[at + 1] ?? header
  const taken = Math.max(header - above, Math.min(delta, below - header))
  return heights.map((height, index) => {
    if (index === at) return above + taken
    return index === at + 1 ? below - taken : height
  })
}
