import { expect, test } from 'bun:test'

import { nowInSeconds } from '../src/domain/session'
import listAll from '../src/queries/list-all-sessions'
import { fakeCore } from './fake-core'

test('every session is listed once under what it needs from you, with its folder and files changed', async () => {
  const { core, documents } = fakeCore()
  const asked: string[] = []
  const files: Record<string, number> = { 'git:/acme/api': 2, 'git:/acme/web': 0 }
  const request = async (_name: string, { address }: { address: string }) => {
    asked.push(address)
    if (!(address in files)) throw new Error('not a repository')
    return { files: Array.from({ length: files[address]! }) }
  }
  const add = (key: string, state: string, folder: string, seenAt = nowInSeconds()) =>
    documents.set(`sessions ${key}`, { state, since: 5, seenAt, follows: [], title: key, folder })
  add('asks', 'waiting', '/acme/api')
  add('built', 'idle', '/acme/api')
  add('quiet', 'idle', '/acme/web')
  add('busy', 'working', '/acme/web')
  add('stopped', 'idle', '/acme/nowhere', 1)

  const settings = { claudeFolder: '/nowhere', folderAddress: 'git:{folder}' }
  const { groups } = await listAll({ core: { ...core, request }, settings } as never)

  expect(groups.map(({ name, sessions }) => [name, sessions.map(one => one.title)])).toEqual([
    ['Needs input', ['asks']],
    ['Ready for review', ['built']],
    ['Working', ['busy']],
    ['Done', ['quiet', 'stopped']],
  ])
  expect(groups[1]!.sessions[0]).toMatchObject({ address: 'claude:built', folder: '/acme/api', files: 2, since: 5 })
  expect(asked.toSorted()).toEqual(['git:/acme/api', 'git:/acme/nowhere', 'git:/acme/web'])
})
