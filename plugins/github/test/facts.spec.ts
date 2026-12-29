import { describe, expect, test } from 'bun:test'

import settingsSchema from '../settings.schema.json'
import { readPullRequest } from '../src/adapters/pull-request-reader'
import { mergePullRequest } from '../src/commands/merge-change'
import { addressOfUrl, placeOf, repositoryName } from '../src/domain/pull-request-address'
import { freshSeconds } from '../src/store/pull-requests'

const states = settingsSchema.properties.states.default
const place = placeOf('github:acme/acme-api/7', 'github.com')

const view = {
  number: 7,
  title: 'ACME-1 Add Widget',
  url: place.url,
  headRefName: 'acme-1',
  baseRefName: 'main',
  headRefOid: 'aaa',
  statusCheckRollup: [{ name: 'build', status: 'COMPLETED', conclusion: 'SUCCESS' }],
  latestReviews: [{ author: { login: 'sam' }, state: 'APPROVED', commit: { oid: '' } }],
  reviews: [{ author: { login: 'sam' }, state: 'APPROVED', commit: { oid: 'aaa' } }],
  reviewDecision: 'APPROVED',
  mergeable: 'MERGEABLE',
  mergeStateStatus: 'CLEAN',
}

const fakeGh = (changes: object = {}, isResolved = true) => {
  const calls: string[][] = []
  const gh = async (args: string[]) => {
    calls.push(args)
    const [command, verb] = args
    if (command === 'api') {
      const nodes = [{ isResolved, isOutdated: false }]
      const reviewThreads = { pageInfo: { hasNextPage: false }, nodes }
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads } } } })
    }
    if (command === 'repo') {
      return JSON.stringify({ defaultBranchRef: { name: 'main' }, viewerDefaultMergeMethod: 'SQUASH' })
    }
    if (verb === 'merge') return ''
    return JSON.stringify({ ...view, ...changes, mergeCommit: calls.length > 1 ? { oid: 'bbb' } : null })
  }
  return { gh, calls }
}

const factsWith = (changes: object = {}, isResolved = true) =>
  readPullRequest(fakeGh(changes, isResolved).gh, place, states)

describe('pull request facts', () => {
  test('a clean approved pull request misses nothing', async () => {
    const facts = await factsWith()
    expect(facts.missing).toEqual([])
    expect(facts.mergeable).toBe(true)
    expect(facts.reviews).toEqual([{ name: 'sam', state: 'approved', commit: 'aaa' }])
    expect(freshSeconds(facts)).toBe(180)
  })

  test('says everything that is missing', async () => {
    const changes = {
      statusCheckRollup: [{ context: 'lint', state: 'PENDING' }, { name: 'test', conclusion: 'NEW_WORD' }],
      reviewDecision: 'REVIEW_REQUIRED',
      baseRefName: 'acme-0',
      mergeStateStatus: 'BLOCKED',
    }
    const facts = await factsWith(changes, false)
    expect(facts.missing).toEqual([
      'An approval is missing',
      'Unfinished checks: lint, test',
      'Unresolved review threads: 1',
      'It targets acme-0, not the default branch main',
      'Unknown GitHub status: NEW_WORD. Add it to "Status values" in the GitHub settings',
      'GitHub reports this pull request is blocked by a branch rule',
    ])
    expect(freshSeconds(facts)).toBe(30)
  })
})

describe('merge', () => {
  test('refuses head commit changed and never calls merge', async () => {
    const { gh, calls } = fakeGh()
    const facts = await factsWith()
    await expect(mergePullRequest(gh, facts, { headCommit: 'old' })).rejects.toThrow('head commit changed')
    expect(calls).toEqual([])
  })

  test('refuses when something is missing', async () => {
    const { gh, calls } = fakeGh()
    const facts = await factsWith({}, false)
    await expect(mergePullRequest(gh, facts, { headCommit: 'aaa' })).rejects.toThrow('Unresolved review threads')
    expect(calls).toEqual([])
  })

  test('merges the looked-at commit with the repository method, without bypass', async () => {
    const { gh, calls } = fakeGh()
    const facts = await factsWith()
    calls.push([])
    await mergePullRequest(gh, facts, { headCommit: 'aaa' })
    const command = calls.find(call => call[1] === 'merge')
    expect(command).toEqual(['pr', 'merge', place.url, '--squash', '--match-head-commit', 'aaa'])
  })
})

describe('addresses', () => {
  test('reads pull request links and remotes', () => {
    expect(addressOfUrl('https://github.com/acme/acme-api/pull/7')).toBe('github:acme/acme-api/7')
    expect(repositoryName('git@github.com:acme/acme-api.git')).toBe('acme/acme-api')
    expect(repositoryName('acme/acme-api')).toBe('acme/acme-api')
    expect(() => placeOf('github:acme/7', 'github.com')).toThrow()
  })
})
