import { inBatches } from '@imhalawa/forge-sdk/in-batches'

import { newSideOf } from '../domain/marked-text'
import type { ReviewedFolder } from './reviewed-folder'

const readText = async (reviewed: ReviewedFolder, path: string): Promise<string | undefined> => {
  try {
    const patch = (await reviewed.readWhole(path))?.patch
    return patch === undefined ? undefined : newSideOf(patch)
  } catch {
    return undefined
  }
}

export const readTexts = async (reviewed: ReviewedFolder, paths: string[]) =>
  new Map(await inBatches(paths, async path => [path, await readText(reviewed, path)] as const))
