import { addressOf } from './keys'
import { stageOf } from './stage'
import type { Settings, Stage, WorkItem } from './types'

const TONES: Record<Stage, string> = { todo: 'neutral', doing: 'active', done: 'good' }
const ICONS: Record<Stage, string> = { todo: 'pending', doing: 'progress', done: 'done' }

export const toNode = (item: WorkItem, settings: Settings) => {
  const stage = stageOf(item, settings)
  return {
    label: `${item.key} ${item.title}`,
    state: item.status || undefined,
    icon: stage && ICONS[stage],
    tone: stage && TONES[stage],
    url: item.url,
  }
}

export const toDetails = (item: WorkItem, settings: Settings) => ({
  key: item.key,
  title: item.title,
  status: item.status,
  stage: stageOf(item, settings),
  url: item.url,
  parent: item.parent && addressOf(item.parent),
  type: item.type || undefined,
})
