import { expect, test } from 'bun:test'
import type { Link, Session } from '@imhalawa/forge-sdk/work/session'

import { choiceOf } from '../page/src/domain/session-choice'

const session = (address: string, isGone = false): Session =>
  ({ address, node: { label: address }, standing: 'working', isGone })
const [one, two, three] = [session('claude:one'), session('claude:two'), session('claude:three', true)]
const everyone = [one, two, three]
const link = (from: string, to: string): Link => ({ from, name: 'agent.works-on', to, at: 1 })
const links = [link(one.address, 'acme:api'), link(two.address, 'acme:part'), link(three.address, 'acme:api')]
const known = { sessions: everyone, everyone, links }
const work = { at: 'acme:api', address: 'acme:api', scope: 'acme:api', all: ['acme:api'], part: ['acme:part'] }
const chosen = (given: Partial<Parameters<typeof choiceOf>[0]>) => choiceOf({ ...known, ...given }).session?.address

test('shows the agent of the open part, else of the task, else any awake one', () => {
  expect(chosen({ work: { ...work, all: ['acme:api', 'acme:part'] } })).toBe(two.address)
  expect(chosen({ work: { ...work, part: [] } })).toBe(one.address)
  expect(choiceOf(known).ofTask).toEqual([one, two])
})

test('a page of an address shows its own agents, the one its review tells first', () => {
  const here = 'acme:api'

  expect(chosen({ here })).toBe(one.address)
  expect(chosen({ here, told: { address: here, session: two.address } })).toBe(two.address)
  expect(chosen({ here, told: { address: 'acme:other', session: two.address } })).toBe(one.address)
  expect(choiceOf({ ...known, here, told: { address: here, session: two.address } }).choices)
    .toEqual([two, one, three])
  expect(chosen({ here: 'acme:none' })).toBeUndefined()
})

test('a picked agent stays while the page it was picked on does', () => {
  const opened = { address: two.address, on: 'acme:api' }

  expect(chosen({ work, opened })).toBe(two.address)
  expect(chosen({ work: { ...work, scope: 'acme:other', part: [] }, opened })).toBe(one.address)
})
