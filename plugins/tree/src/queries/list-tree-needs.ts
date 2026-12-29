import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, list, text } from '@imhalawa/forge-sdk/shapes'
import { needsOfTask } from '@imhalawa/forge-sdk/work/needs'
import { taskHash } from '@imhalawa/forge-sdk/work/work-item'

import { tasksOf } from '../adapters/tasks'
import type { Settings } from '../settings'
import { viewTree } from './read-tree'

export const about = 'What in your work waits for you.'
export const output = fields({
  needs: list(fields({ id: text, address: text, title: text }, { why: text, href: text, actions: list(anything) })),
})
export const timeoutSeconds = 20

export default async ({ core, settings }: Asked<Settings>) => {
  const tasks = await tasksOf(core, viewTree(core, settings))
  const needs = tasks.flatMap(needsOfTask).map(({ task, part, item, title, why }) => ({
    id: item.id, address: item.address, title, why, href: taskHash(task.address, part.id), actions: item.node.actions,
  }))
  return { needs }
}
