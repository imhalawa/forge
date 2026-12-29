import { expect, test } from 'bun:test'
import type { Session } from '@imhalawa/forge-sdk/work/session'

import { createHolding } from '../page/src/domain/held-choice'

const session = (address: string): Session =>
  ({ address, node: { label: address }, standing: 'working', isGone: false })
const [one, two] = [session('claude:one'), session('claude:two')]
const shown = (of?: Session, choices: Session[] = of ? [of] : []) => ({ session: of, choices, scope: 'acme:api' })

test('the agent you wrote a draft to stays shown when it leaves the list', () => {
  const drafted = new Set<string>()
  const hold = createHolding(address => drafted.has(address))
  hold(shown(one), [one])
  drafted.add(one.address)

  expect(hold(shown(), [])).toMatchObject({ session: one, choices: [one] })
  expect(hold(shown(two), [two])).toMatchObject({ session: one, choices: [one, two] })
  expect(hold({ ...shown(), scope: 'acme:other' }, []).session).toBeUndefined()

  drafted.clear()
  expect(hold(shown(two), [two]).session).toEqual(two)
})

test('the chat still follows the work while the drafted agent is listed', () => {
  const hold = createHolding(address => address === one.address)
  hold(shown(one), [one, two])

  expect(hold(shown(two), [one, two]).session).toEqual(two)
})

test('an agent you pick is shown, draft or not', () => {
  const hold = createHolding(() => true)
  hold(shown(one), [one, two])

  expect(hold(shown(two), [one, two], two.address).session).toEqual(two)
})
