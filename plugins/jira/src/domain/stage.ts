import type { Settings } from '../settings'
import type { Ticket } from './ticket'

export type Stage = 'todo' | 'doing' | 'done'

export const stageOf = (
  item: Pick<Ticket, 'status' | 'category'>,
  settings: Settings,
): Stage | undefined => {
  const chosen = settings.stages[item.status]
  if (chosen) return chosen
  if (settings.doneStatuses.includes(item.status)) return 'done'
  return settings.categories[item.category]
}
