import { partShown } from '@imhalawa/forge-sdk/work/needs'
import { taskHash, taskWith, type WorkItem } from '@imhalawa/forge-sdk/work/work-item'

export type TaskRoute = { task?: WorkItem; part?: WorkItem; moved?: string }

export const taskRoute = (tasks: WorkItem[], address?: string, item?: string): TaskRoute => {
  const task = address === undefined ? tasks[0] : taskWith(tasks, address)
  if (!task) return {}
  const part = partShown(task, item ?? address)
  if (address === task.address) return { task, part }
  return { task, part, moved: taskHash(task.address, item ?? address) }
}
