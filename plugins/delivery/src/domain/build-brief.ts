import { runAddress } from './addresses'
import type { BuildStart } from './build-start'
import type { Run } from './run'

type Worktree = {
  folder: string
  baseCommit: string
}

const HOW = [
  'Use the implement skill when you have it.',
  'Build test first, one criterion at a time.',
  'Save your progress with the change-run tool.',
  'Leave every change unstaged. Never commit, push or open a pull request.',
  'When every criterion holds and the full test suite passes, change the state of your lane to review.',
  'When you need an answer, change it to stopped, with stoppedFrom building and a finding.',
]

export const buildBrief = (run: Run, { name, row, lane, baseRef }: BuildStart, worktree: Worktree): string => {
  const { parent, tasks = [] } = run.record.plan ?? {}
  const task = tasks.find(candidate => candidate.key === row.subTask)
  const title = task?.title ?? row.title ?? ''
  const criteria = row.criteria ?? row.rules ?? []

  return [
    `Build "${name}" for ${run.key} ${parent?.title ?? ''}`.trim(),
    '',
    `Sub-task: ${row.subTask} ${title}`.trim(),
    `Delivery: ${runAddress(run.key)}`,
    `Part: ${row.pr}`,
    `Lane: ${lane.id}`,
    `Working folder: ${worktree.folder}`,
    `Branch: ${lane.branch}, cut from ${baseRef} at ${worktree.baseCommit}`,
    '',
    'Criteria:',
    ...criteria.map((criterion, index) => `${index}. ${criterion}`),
    '',
    ...HOW,
  ].join('\n')
}
