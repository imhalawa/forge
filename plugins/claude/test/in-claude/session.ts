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

test('a turn that ends with a question still waits after a background agent uses a tool', async ($, on) => {
  const said: { state: string; note?: string }[] = []
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/acme' })
  on('turn.start', (_, event) => event as never)
  on('turn.complete', () => ({ text: '' }) as never)
  on('tool.call', () => ({ result: 'done', text: 'done' }) as never)
  on('session.id', () => ({ value: 'one' }) as never)
  on('session.cwd', () => ({ value: '/work/acme' }) as never)
  on('http.fetch', (_, event) => {
    const { init } = event as { init: { body: string } }
    const { params } = JSON.parse(init.body) as { params: { name: string; input: (typeof said)[number] } }
    if (params.name === 'report-session-state') said.push(params.input)
    return { value: { text: JSON.stringify({ result: {} }) } } as never
  })

  await $.turn.start({ turnId: 'first' } as never)
  await $.turn.complete({ turnId: 'first', reason: 'answer', answer: 'Done.\n\nShall I push?' } as never)
  await $.tool.call({ tool: 'Read', file_path: '/a', agentId: 'helper' } as never)
  await clock.advance(0)

  expect(said.at(-1)).toMatchObject({ state: 'waiting', note: 'Shall I push?' })
})
