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

export const NO_SESSION = 'No agent session is working in this folder. Start one, then send again. Your comments '
  + 'are saved.'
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

const mayHaveArrived = (error: unknown): boolean => error instanceof Problem && error.code === 'timeout'

export const sendToAttached = async (
  { core, folder }: { core: Core; folder: string },
  branch: string,
  commandId: string,
  message: { text: string; shown: string },
): Promise<void> => {
  const attached = await readAttached(core, folder, branch)
  const newest = await newestBuilder(core, folder)
  const [first, second] = [...new Set([attached, newest])].filter(session => session !== undefined)
  if (!first) throw new Problem('refused', NO_SESSION)

  const sendTo = async (address: string, id: string) => {
    await core.request('send-session-message', { address, input: message, commandId: id })
    await saveAttached(core, folder, branch, address)
  }
  await sendTo(first, commandId).catch(error => {
    if (!second || mayHaveArrived(error)) throw error
    return sendTo(second, `${commandId}:next`)
  })
}
