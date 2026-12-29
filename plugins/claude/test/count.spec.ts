import { expect, test } from 'bun:test'

import { countOfWorking } from '../src/domain/working-count'

test('says how many agents work', () => {
  expect(countOfWorking([])).toEqual({ amount: 0, text: 'No agents working' })
  expect(countOfWorking(['working', 'idle'])).toEqual({ amount: 1, text: '1 agent working' })
  expect(countOfWorking(['working', 'working', 'gone'])).toEqual({ amount: 2, text: '2 agents working' })
})
