import type { Core } from '../../../packages/sdk/src'
import { drawTree } from './draw'
import { addressesWithin, buildForest } from './forest'
import { readNodes } from './nodes'
import type { DrawnNode, Settings } from './types'

export const viewTree = async (core: Core, settings: Settings, address?: string): Promise<{ roots: DrawnNode[] }> => {
  const { under, depth } = settings
  const links = await core.links({ names: under })
  const forest = buildForest(links, under)
  const roots = address ? [address] : forest.roots

  const addresses = addressesWithin(forest, roots, depth)
  const shownNodes = await readNodes(core, addresses)

  return { roots: drawTree(forest, roots, shownNodes, depth) }
}
