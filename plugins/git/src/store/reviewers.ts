import type { Core } from '@imhalawa/forge-sdk'

const COLLECTION = 'reviewers'

type Kept = { sessions: string[] }

export const readReviewers = async (core: Core, folder: string): Promise<string[]> => {
  const kept = await core.get<Kept>(COLLECTION, folder)
  return kept?.value.sessions ?? []
}

export const addReviewer = async (core: Core, folder: string, session: string): Promise<void> => {
  const sessions = await readReviewers(core, folder)
  await core.put(COLLECTION, folder, { sessions: [...sessions, session] })
}
