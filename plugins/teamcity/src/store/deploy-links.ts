import { addressOf, repositoryNameOf } from '../domain/deploy-address'
import type { MergedChange } from '../domain/merged-change'
import { entriesOf } from '../domain/pipeline'
import { type Context, refreshDeploy, storedDeploy } from './deploys'

const UNMAPPED_COLLECTION = 'unmapped'

const noticeOnce = async ({ core }: Context, repository: string): Promise<void> => {
  if (await core.get(UNMAPPED_COLLECTION, repository)) return

  const text = `No TeamCity pipeline is mapped for ${repository}. Add it to the TeamCity pipelines setting.`
  await core.commit({
    writes: [{ collection: UNMAPPED_COLLECTION, key: repository, value: { at: Date.now() }, expects: 0 }],
    events: [{ name: 'notice-raised', data: { text, show: ['activity', 'toast', 'news'] } }],
  })
}

export const linkDeploys = async (
  context: Context,
  change: string,
  { state, repository, mergeCommit, mergedAt }: MergedChange,
): Promise<void> => {
  if (state !== 'merged' || !mergeCommit) return

  const name = repositoryNameOf(repository)
  const mapped = context.settings.pipelines[name]
  if (!mapped) return noticeOnce(context, name)
  if ('none' in mapped) {
    await context.core.link({ from: change, name: 'deploy.not-needed', to: change })
    return
  }

  for (const { server, track = '' } of entriesOf(mapped)) {
    const address = addressOf({ server, track, repository, commit: mergeCommit })
    await context.core.link({ from: change, name: 'deploy.runs', to: address })
    if (!(await storedDeploy(context, address))) await refreshDeploy(context, address, { change, mergedAt })
  }
}
