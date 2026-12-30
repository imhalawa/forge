import { expect, test } from 'bun:test'

import type { PullRequest } from '../src/domain/pull-request'
import { nodeOf } from '../src/queries/read-tree-node'

const open = { number: 7, title: 'Add Widget', url: 'https://github.com/acme/acme-api/pull/7', state: 'open' }

test('an open pull request with a failed check reads as failed', () => {
  const facts = { ...open, checks: [{ name: 'build', state: 'failed' }], reviews: [], missing: [] }
  expect(nodeOf(facts as unknown as PullRequest, 'github.com')).toMatchObject({ state: 'Checks failed', tone: 'bad' })
})
