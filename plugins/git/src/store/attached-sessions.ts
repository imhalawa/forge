import { type Core, Problem } from '@imhalawa/forge-sdk'

import { addressOf } from '../adapters/folder-address'
import { readReviewers } from './reviewers'

const COLLECTION = 'review-sessions'

const keyOf = (folder: string, branch: string): string => `${folder}\n${branch}`

const readAttached = async (core: Core, folder: string, branch: string): Promise<string | undefined> => {
  const kept = await core.get<{ session: string }>(COLLECTION, keyOf(folder, branch))
  return kept?.value.session
}

const saveAttached = async (core: Core, folder: string, branch: string, session: string): Promise<void> => {
  await core.put(COLLECTION, keyOf(folder, branch), { session })
}

export const NO_SESSION = 'No agent session works on this folder. Open one, then send again. Your comments are kept.'
const WORKS_ON = 'agent.works-on'

const newestBuilder = async (core: Core, folder: string): Promise<string | undefined> => {
  const links = await core.links({ to: addressOf(folder), names: [WORKS_ON] })
  const reviewers = await readReviewers(core, folder)
  const builders = links.filter(({ from }) => !reviewers.includes(from))
  const [newest] = builders.toSorted((first, second) => second.at - first.at)
  return newest?.from
}

export const findSession = async (core: Core, folder: string, branch: string): Promise<string | undefined> =>
  (await readAttached(core, folder, branch)) ?? newestBuilder(core, folder)

export const attachedSession = async (core: Core, folder: string, branch: string): Promise<string> => {
  const session = await findSession(core, folder, branch)
  if (!session) throw new Problem('refused', NO_SESSION)
  await saveAttached(core, folder, branch, session)
  return session
}
