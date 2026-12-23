import type { Lane, Run, RunRecord, Settings } from '../src/types'

export const SETTINGS: Settings = {
  source: 'own',
  ticketAddress: 'jira:{key}',
  changeAddress: 'github:{owner}/{repo}/{number}',
  folderAddress: 'git:{folder}',
  environments: ['testing', 'production'],
  doneStatuses: ['Done'],
}

export const run = (lane: Partial<Lane>, more: Partial<RunRecord> = {}): Run => ({
  key: 'ACME-1',
  record: {
    parent: 'ACME-1',
    plan: { prs: [{ pr: 'S1·1', subTask: 'ACME-2', name: 'Add Widget' }] },
    lanes: [{ id: 'wt-1', pr: 'S1·1', subTask: 'ACME-2', state: 'building', ...lane }],
    ...more,
  },
})
