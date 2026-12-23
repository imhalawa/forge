import type { Forest } from './forest'
import type { DrawnNode, ShownNode } from './types'

export const drawTree = (
  forest: Forest,
  roots: string[],
  shownNodes: Map<string, ShownNode>,
  depth: number,
): DrawnNode[] => {
  const alreadyShown = new Set<string>()

  const draw = (address: string, level: number): DrawnNode => {
    const shown = shownNodes.get(address) ?? { node: { label: address } }
    const drawn: DrawnNode = { address, ...shown }

    if (alreadyShown.has(address)) return { ...drawn, isReference: true }
    alreadyShown.add(address)

    const childAddresses = level < depth ? forest.childrenOf.get(address) ?? [] : []
    if (childAddresses.length === 0) return drawn

    const children = childAddresses.map(child => draw(child, level + 1))
    return { ...drawn, children }
  }

  return roots.map(root => draw(root, 0))
}
