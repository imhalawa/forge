import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, list, text } from '@imhalawa/forge-sdk/shapes'
import { withAskingAgents } from '@imhalawa/forge-sdk/work/asking-agents'
import { needsOfTask } from '@imhalawa/forge-sdk/work/needs'
import { FOLDER_LINKS, SESSION_LINKS, sessionAddresses, sessionsFrom } from '@imhalawa/forge-sdk/work/session'
import type { DrawnNode, RowNode } from '@imhalawa/forge-sdk/work/tree-node'
import { itemOf, taskHash } from '@imhalawa/forge-sdk/work/work-item'

import type { Settings } from '../settings'
import { viewTree } from './read-tree'

export const about = 'What in your work waits for you.'
export const output = fields({
  needs: list(fields({ id: text, address: text, title: text }, { why: text, href: text, actions: list(anything) })),
})
export const timeoutSeconds = 20

export default async ({ core, settings }: Asked<Settings>) => {
  const [{ roots }, links] = await Promise.all([
    viewTree(core, settings),
    core.links({ names: [...SESSION_LINKS, ...FOLDER_LINKS] }),
  ])
  const addresses = sessionAddresses(links)
  const nodes = addresses.length > 0 ? await core.requestMany<RowNode>('read-tree-node', addresses) : []
  const tasks = withAskingAgents((roots as DrawnNode[]).map(itemOf), sessionsFrom(nodes, []), links)
  const needs = tasks.flatMap(needsOfTask).map(({ task, part, item, title, why }) => ({
    id: item.id, address: item.address, title, why, href: taskHash(task.address, part.id), actions: item.node.actions,
  }))
  return { needs }
}
