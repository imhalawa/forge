import { addressOf } from './keys'
import { stageOf } from './stage'
import type { Settings, Stage, WorkItem } from './types'

const TONES: Record<Stage, string> = { todo: 'neutral', doing: 'active', done: 'good' }

export const toNode = (item: WorkItem, settings: Settings) => {
  const stage = stageOf(item, settings)
  return {
    label: `${item.key} ${item.title}`,
    state: item.status || undefined,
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
