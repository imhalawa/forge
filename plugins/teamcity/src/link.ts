import { addressOf } from './address'
import { entriesOf, pipelinesOf } from './configured'
import { type Context, refresh, storedDeploy } from './deploys'
import { repositoryNameOf } from './reading'
import type { ChangeFacts } from './types'

const UNMAPPED_COLLECTION = 'unmapped'

const noticeOnce = async ({ core }: Context, repository: string): Promise<void> => {
  if (await core.get(UNMAPPED_COLLECTION, repository)) return

  const text = `No TeamCity pipeline is mapped for ${repository}. Add it to the TeamCity pipelines setting.`
  await core.commit({
    writes: [{ collection: UNMAPPED_COLLECTION, key: repository, value: { at: Date.now() }, expects: 0 }],
    events: [{ name: 'notice-raised', data: { text } }],
  })
}

export const linkDeploys = async (
  context: Context,
  change: string,
  { state, repository, mergeCommit, mergedAt }: ChangeFacts,
): Promise<void> => {
  if (state !== 'merged' || !mergeCommit) return

  const name = repositoryNameOf(repository)
  const mapped = pipelinesOf(context.settings)[name]
  if (!mapped) return noticeOnce(context, name)

  for (const { server, track = '' } of entriesOf(mapped)) {
    const address = addressOf({ server, track, repository, commit: mergeCommit })
    await context.core.link({ from: change, name: 'deploy.runs', to: address })
    if (!(await storedDeploy(context, address))) await refresh(context, address, { change, mergedAt })
  }
}

export const linkChange = async (context: Context, change: string): Promise<void> => {
  const facts = await context.core.request<ChangeFacts>('read-change', { address: change })
  await linkDeploys(context, change, facts)
}
