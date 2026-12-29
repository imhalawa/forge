import { expect, test } from 'bun:test'

import { nowInSeconds } from '../src/domain/session'
import listAsking from '../src/queries/list-asking-sessions'
import { fakeCore } from './fake-core'

test('answers each waiting session once, newest first, and no other', async () => {
  const { core, documents } = fakeCore()
  const session = (state: string, since: number) =>
    ({ state, since, seenAt: nowInSeconds(), follows: [], title: `Session ${since}` })
  documents.set('sessions one', session('waiting', 1))
  documents.set('sessions two', session('working', 2))
  documents.set('sessions three', session('waiting', 3))

  const { needs } = await listAsking({ core, settings: { claudeFolder: '/nowhere' } } as never)

  expect(needs.map(one => one.title)).toEqual(['Answer “Session 3”', 'Answer “Session 1”'])
  expect(needs[0]).toMatchObject({ address: 'claude:three', why: 'The agent waits for you' })
})
