import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { anything, fields, flag, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { readTexts } from '../adapters/marked-text'
import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import type { Settings } from '../settings'
import { markReviewed, unmarkReviewed } from '../store/reviewed-marks'

export const about = 'Marks one file as reviewed, or unmarks it. Stages nothing.'
export const answersFor = ['git']
export const input = fields({ path: text, version: text, isReviewed: flag })
export const output = anything

type Input = ValueOf<typeof input>

const CHANGED = 'This file changed since you looked. Read it again, then mark it.'

export const markFile = async (reviewed: ReviewedFolder, { path, version, isReviewed }: Input) => {
  const { core, folder, readFiles } = reviewed
  if (!isReviewed) {
    await unmarkReviewed(core, folder, path)
    return {}
  }
  const texts = await readTexts(reviewed, [path])
  const files = await readFiles()
  const isSeen = files.some(file => file.path === path && file.version === version)
  if (!isSeen) throw new Problem('changed', CHANGED)
  await markReviewed(core, folder, path, version, texts.get(path))
  return {}
}

export default async (asked: Asked<Settings, Input>) => markFile(await reviewedFolder(asked), asked.input)
