import type { Core } from '@imhalawa/forge-sdk'
import { withAskingAgents } from '@imhalawa/forge-sdk/work/asking-agents'
import { finishedLast } from '@imhalawa/forge-sdk/work/needs'
import { FOLDER_LINKS, SESSION_LINKS, sessionAddresses, sessionsFrom } from '@imhalawa/forge-sdk/work/session'
import type { DrawnNode, RowNode } from '@imhalawa/forge-sdk/work/tree-node'
import { itemOf, type WorkItem } from '@imhalawa/forge-sdk/work/work-item'

export const tasksOf = async (core: Core, tree: Promise<{ roots: unknown[] }>): Promise<WorkItem[]> => {
  const [{ roots }, links] = await Promise.all([tree, core.links({ names: [...SESSION_LINKS, ...FOLDER_LINKS] })])
  const addresses = sessionAddresses(links)
  const nodes = addresses.length > 0 ? await core.requestMany<RowNode>('read-tree-node', addresses) : []
  const tasks = withAskingAgents((roots as DrawnNode[]).map(itemOf), sessionsFrom(nodes, []), links)
  return finishedLast(tasks)
}
