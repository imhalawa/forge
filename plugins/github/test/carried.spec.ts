import { expect, test } from 'bun:test'

import type { Core } from '@imhalawa/forge-sdk'
import { carriedBy } from '../src/store/carrying-commits'

const merge = { repository: 'acme/acme-api', mergeCommit: 'aaa' }

const fakeCore = () => {
  let kept: unknown
  const core = {
    get: async () => (kept ? { key: 'aaa', version: 1, value: kept } : undefined),
    put: async (_collection: string, _key: string, value: unknown) => {
      kept = value
    },
  }
  return core as unknown as Core
}

test('a commit carries the merge when it is the same or ahead, and is compared once', async () => {
  const statuses: Record<string, string> = { aaa: 'identical', bbb: 'ahead', ccc: 'behind', ddd: 'diverged' }
  const compared: string[] = []
  const gh = async ([, path = '']: string[]) => {
    const commit = path.split('...')[1]!.split('?')[0]!
    compared.push(commit)
    return statuses[commit]!
  }

  const core = fakeCore()
  const commits = Object.keys(statuses)
  expect(await carriedBy(core, gh, merge, commits)).toEqual(['aaa', 'bbb'])
  expect(await carriedBy(core, gh, merge, commits)).toEqual(['aaa', 'bbb'])
  expect(compared).toEqual(commits)
})

test('a failed comparison is a problem, never a no', async () => {
  const gh = async () => {
    throw new Error('gh: HTTP 500')
  }
  const work = carriedBy(fakeCore(), gh, merge, ['bbb'])
  await expect(work).rejects.toThrow('500')
})
