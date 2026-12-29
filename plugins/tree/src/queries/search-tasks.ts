import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, list, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { tasksOf } from '../adapters/tasks'
import { foundTasks } from '../domain/found-tasks'
import type { Settings } from '../settings'
import { viewTree } from './read-tree'

export const about = 'Your tasks that hold a text.'
export const input = fields({}, { text })
export const output = fields({ roots: list(fields({ address: text, node: anything })) })
export const timeoutSeconds = 20

type Input = ValueOf<typeof input>

export default async ({ core, settings, input }: Asked<Settings, Input>) =>
  ({ roots: foundTasks(await tasksOf(core, viewTree(core, settings)), input.text ?? '') })
