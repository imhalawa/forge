import type { Lane, Run, RunRecord } from '../src/domain/run'
import type { Settings } from '../src/settings'

export const SETTINGS: Settings = {
  ticketAddress: 'jira:{key}',
  changeAddress: 'github:{owner}/{repo}/{number}',
  folderAddress: 'git:{folder}',
  environments: ['testing', 'production'],
  doneStatuses: ['Done'],
  startsBuilding: true,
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
