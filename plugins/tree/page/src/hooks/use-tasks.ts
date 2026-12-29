import { withAskingAgents } from '@imhalawa/forge-sdk/work/asking-agents'
import { finishedLast } from '@imhalawa/forge-sdk/work/needs'
import type { DrawnNode } from '@imhalawa/forge-sdk/work/tree-node'
import { itemOf } from '@imhalawa/forge-sdk/work/work-item'
import { type Shell, unreadable, useSessions } from '@imhalawa/forge-web/ui'

export const useTasks = (shell: Shell) => {
  const { value, problem } = shell.useAsk<{ roots: DrawnNode[] }>('read-tree')
  const { sessions, links } = useSessions()
  const undrawable = value && unreadable(value)
  const roots = value && !undrawable ? value.roots : []
  const tasks = finishedLast(withAskingAgents(roots.map(itemOf), sessions, links))
  return { tasks, isRead: value !== undefined || problem !== undefined, problem: problem ?? undrawable }
}
