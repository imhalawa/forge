import { expect, test } from 'bun:test'
import type { Session } from '@imhalawa/forge-sdk/work/session'

import { hostsFor, isOver, nestedUnder } from '@imhalawa/forge-sdk/work/nesting'

test('nests sessions and sub-agents under the one they are part of, also when that is a loop', () => {
  const session = (address: string, partOf?: string): Session =>
    ({ address, partOf, node: { label: address }, standing: 'working', isGone: false })
  const subAgent: Session = { ...session('b/1', 'b'), isSubAgent: true, isGone: true }
  const everyone = [session('a'), session('b', 'a'), session('c'), subAgent]
  const told = (roots: Session[], all: Session[]) =>
    nestedUnder(roots, all).map(({ session: { address }, level }) => `${level} ${address}`)

  expect(told([everyone[1]!, everyone[0]!], everyone)).toEqual(['0 a', '1 b', '2 b/1'])
  expect(told([everyone[1]!], everyone)).toEqual(['0 b', '1 b/1'])
  expect(hostsFor(everyone[0]!, everyone).map(({ address }) => address)).toEqual(['c'])
  expect(isOver({ session: subAgent, level: 2 })).toBe(true)

  const loop = [session('a', 'b'), session('b', 'a')]
  expect(told([loop[0]!], loop)).toEqual(['0 a', '1 b'])
})
