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

export const listReviewers = async (core: Core): Promise<string[]> => {
  const documents = await core.list<Kept>(COLLECTION)
  return documents.flatMap(({ value }) => value.sessions)
}

const CURRENT = 'review-agents'

const keyOf = (folder: string, branch: string): string => `${folder}\n${branch}`

export const readReviewAgent = async (core: Core, folder: string, branch: string): Promise<string | undefined> => {
  const kept = await core.get<{ session: string }>(CURRENT, keyOf(folder, branch))
  return kept?.value.session
}

export const saveReviewAgent = async (core: Core, folder: string, branch: string, session: string): Promise<void> => {
  await core.put(CURRENT, keyOf(folder, branch), { session })
  await addReviewer(core, folder, session)
}
