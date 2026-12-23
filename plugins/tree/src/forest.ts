import type { Link } from '../../../packages/sdk/src'

export type Forest = {
  roots: string[]
  childrenOf: Map<string, string[]>
}

export const buildForest = (links: Link[], under: string[]): Forest => {
  const inOrder = [...links].sort((first, second) => under.indexOf(first.name) - under.indexOf(second.name))
  const childrenOf = new Map<string, string[]>()

  for (const { from, to } of inOrder) {
    const children = childrenOf.get(from) ?? []
    if (!children.includes(to)) childrenOf.set(from, [...children, to])
  }

  const reached = new Set(links.map(link => link.to))
  const roots = [...childrenOf.keys()].filter(address => !reached.has(address))

  return { roots, childrenOf }
}

export const addressesWithin = (forest: Forest, roots: string[], depth: number): string[] => {
  const found = new Set(roots)
  let level = roots

  for (let step = 0; step < depth; step += 1) {
    const children = level.flatMap(address => forest.childrenOf.get(address) ?? [])
    level = [...new Set(children)].filter(address => !found.has(address))
    level.forEach(address => found.add(address))
  }
  return [...found]
}
