import type { Core } from '@imhalawa/forge-sdk'

import type { Versions } from '../domain/approval'
import type { Summary } from '../domain/summary'

const COLLECTION = 'summaries'

type Kept = Summary & { versions: Versions }

const keyOf = (folder: string, branch: string): string => `${folder}\n${branch}`

export const saveSummary = async (core: Core, folder: string, branch: string, kept: Kept): Promise<void> => {
  await core.put(COLLECTION, keyOf(folder, branch), kept)
}

export const readSummary = async (core: Core, folder: string, branch: string): Promise<Kept | undefined> => {
  const document = await core.get<Kept>(COLLECTION, keyOf(folder, branch))
  return document?.value
}
