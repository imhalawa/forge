import type { Asked, Core } from '@imhalawa/forge-sdk'

import { readNodes } from '../adapters/node-reader'
import { type DrawnNode, drawTree } from '../domain/drawn-tree'
import { addressesWithin, buildForest } from '../domain/forest'
import type { Settings } from '../settings'

export const answersFor = ['all']

export const forAgents = true

export const viewTree = async (core: Core, settings: Settings, address?: string): Promise<{ roots: DrawnNode[] }> => {
  const { under, depth } = settings
  const links = await core.links({ names: under })
  const forest = buildForest(links, under)
  const roots = address ? [address] : forest.roots

  const addresses = addressesWithin(forest, roots, depth)
  const shownNodes = await readNodes(core, addresses)

  return { roots: drawTree(forest, roots, shownNodes, depth) }
}

export default ({ address, core, settings }: Asked<Settings>) => viewTree(core, settings, address)
