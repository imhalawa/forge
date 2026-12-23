import type { Settings, Stage, WorkItem } from './types'

export const stageOf = (
  item: Pick<WorkItem, 'status' | 'category'>,
  settings: Settings,
): Stage | undefined => {
  const chosen = settings.stages[item.status]
  if (chosen) return chosen
  if (settings.doneStatuses.includes(item.status)) return 'done'
  return settings.categories[item.category]
}
