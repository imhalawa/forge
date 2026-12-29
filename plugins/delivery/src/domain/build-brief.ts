import { runAddress } from './addresses'
import type { BuildStart } from './build-start'
import type { Run } from './run'

type Worktree = {
  folder: string
  baseCommit: string
}

const HOW = [
  'If you have the implement skill, use it.',
  'Write the test first, one criterion at a time.',
  'Save your progress with the change-run tool.',
  'Leave every change unstaged. Never commit, push or open a pull request.',
  'When every criterion is met and the full test suite passes, set your lane\'s state to "review".',
  'If you need an answer from the user, set the state to "stopped", set stoppedFrom to "building", put your '
    + 'question in finding.summary and any choices in finding.options.',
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
    `Branch: ${lane.branch}, created from ${baseRef} at ${worktree.baseCommit}`,
    '',
    'Criteria:',
    ...criteria.map((criterion, index) => `${index}. ${criterion}`),
    '',
    ...HOW,
  ].join('\n')
}
