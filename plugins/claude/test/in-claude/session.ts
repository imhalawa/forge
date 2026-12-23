import { expect, mock, test } from 'claude-code/testing'

type Asked = {
  name: string
  address: string
  input: { state: string }
}

const WORKING = { name: 'report-session-state', address: 'claude:one', input: { state: 'working' } }

test('tells the core that the session works, and goes on when the core is down', async ($, on) => {
  const asked: Asked[] = []
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/acme' })
  on('turn.start', (_, event) => event as never)
  on('session.id', () => ({ value: 'one' }) as never)
  on('session.cwd', () => ({ value: '/work/acme' }) as never)
  on('http.fetch', (_, event) => {
    const { init } = event as { init: { body: string } }
    const { params } = JSON.parse(init.body) as { params: Asked }
    asked.push(params)
    throw new Error('The core is down.')
  })

  for (const turnId of ['first', 'second']) {
    await $.turn.start({ turnId } as never)
    await clock.advance(0)
  }
  expect(asked).toHaveLength(2)
  expect(asked[1]).toMatchObject(WORKING)
})
