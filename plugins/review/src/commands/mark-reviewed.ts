import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { anything, fields, flag, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import type { Settings } from '../settings'
import { markReviewed } from '../store/reviewed-marks'

export const about = 'Marks one file as reviewed, or unmarks it. Stages nothing.'
export const answersFor = ['git']
export const input = fields({ path: text, version: text, isReviewed: flag })
export const output = anything

type Input = ValueOf<typeof input>

const CHANGED = 'This file changed since you looked. Read it again, then mark it.'

export const markFile = async ({ core, folder, readFiles }: ReviewedFolder, { path, version, isReviewed }: Input) => {
  const files = await readFiles()
  const isSeen = files.some(file => file.path === path && file.version === version)
  if (isReviewed && !isSeen) throw new Problem('changed', CHANGED)
  await markReviewed(core, folder, path, version, isReviewed)
  return {}
}

export default async (asked: Asked<Settings, Input>) => markFile(await reviewedFolder(asked), asked.input)
