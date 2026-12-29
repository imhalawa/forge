import { type PluginContext, runSafely, toProblem } from '@imhalawa/forge-sdk'

import { folderAddress, sessionRunner } from '../domain/addresses'
import { buildBrief } from '../domain/build-brief'
import { type BuildStart, nextStart } from '../domain/build-start'
import type { Lane, RunRecord } from '../domain/run'
import type { Settings } from '../settings'
import { updateRun } from '../store/runs'

type Context = PluginContext<Settings>
type Worktree = { folder: string; baseCommit: string }

export const everySeconds = 15

const START_OPTIONS = ['Try again']
const INTERRUPTED = 'Forge stopped before the build session started.'

const changeLane = (context: Context, key: string, id: string, changes: Partial<Lane>): Promise<void> =>
  updateRun(context.core, key, record => ({
    ...record,
    lanes: record.lanes.map(lane => (lane.id === id ? { ...lane, ...changes } : lane)),
  }))

const stopLane = (context: Context, key: string, id: string, summary: string): Promise<void> => {
  const finding = { summary, options: START_OPTIONS }
  return changeLane(context, key, id, { state: 'stopped', stoppedFrom: 'queue', finding })
}

const claimNext = async ({ core }: Context, key: string): Promise<BuildStart | undefined> => {
  let claimed: BuildStart | undefined
  await updateRun(core, key, record => {
    claimed = nextStart({ key, record })
    if (!claimed) return record

    const { lane } = claimed
    const others = record.lanes.filter(other => other.id !== lane.id)
    return { ...record, lanes: [...others, { ...lane, worktree: lane.worktree ?? null, runner: null }] }
  })
  return claimed
}

const worktreeFor = async ({ core, settings }: Context, { lane, row, baseRef }: BuildStart): Promise<Worktree> => {
  if (lane.worktree && lane.baseSha) return { folder: lane.worktree, baseCommit: lane.baseSha }
  return core.request<Worktree>('prepare-worktree', {
    address: folderAddress(settings, row.repo),
    input: { branch: lane.branch, base: baseRef },
    commandId: crypto.randomUUID(),
  })
}

const startBuild = async (context: Context, key: string, start: BuildStart): Promise<void> => {
  const { core } = context
  const { lane, name } = start
  const worktree = await worktreeFor(context, start)
  await changeLane(context, key, lane.id, { worktree: worktree.folder, baseSha: worktree.baseCommit })

  const document = await core.get<RunRecord>('runs', key)
  if (!document) return
  const brief = buildBrief({ key, record: document.value }, start, worktree)
  const session = await core.request<{ address: string }>('start-session', {
    input: { folder: worktree.folder, title: `${key} ${name}`, brief },
    commandId: crypto.randomUUID(),
  })
  await changeLane(context, key, lane.id, { runner: sessionRunner(session.address) })
}

const stopInterrupted = async (context: Context, key: string, record: RunRecord): Promise<void> => {
  const interrupted = record.lanes.filter(lane => lane.state === 'building' && lane.runner === null)
  for (const lane of interrupted) await stopLane(context, key, lane.id, INTERRUPTED)
}

const startAll = async (context: Context, key: string): Promise<void> => {
  for (let start = await claimNext(context, key); start; start = await claimNext(context, key)) {
    const { id } = start.lane
    await startBuild(context, key, start).catch(error => stopLane(context, key, id, toProblem(error).message))
  }
}

export default async (context: Context): Promise<void> => {
  if (!context.settings.startsBuilding) return

  const documents = await context.core.list<RunRecord>('runs')
  for (const { key, value } of documents) {
    await runSafely(async () => {
      await stopInterrupted(context, key, value)
      await startAll(context, key)
    })
  }
}
