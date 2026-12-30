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

type Said = { state: string; note?: string }

const listen = (on: never): Said[] => {
  const hook = on as unknown as (name: string, handler: unknown) => void
  const said: Said[] = []
  hook('turn.start', (_: unknown, event: unknown) => event)
  hook('turn.complete', () => ({ text: '' }))
  hook('tool.call', () => ({ result: 'done', text: 'done' }))
  hook('classic.SessionStart', () => ({}))
  hook('session.id', () => ({ value: 'one' }))
  hook('session.cwd', () => ({ value: '/work/acme' }))
  hook('http.fetch', (_: unknown, event: { init: { body: string } }) => {
    const { params } = JSON.parse(event.init.body) as { params: { name: string; input: Said } }
    if (params.name === 'report-session-state') said.push(params.input)
    return { value: { text: JSON.stringify({ result: {} }) } }
  })
  return said
}

const ASKS = { turnId: 'first', reason: 'answer', answer: 'Done.\n\nShall I push?' }

test('a turn that ends with a question still waits after a background agent uses a tool', async ($, on) => {
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/acme' })
  const said = listen(on as never)

  await $.turn.start({ turnId: 'first' } as never)
  await $.turn.complete(ASKS as never)
  await $.tool.call({ tool: 'Read', file_path: '/a', agentId: 'helper' } as never)
  await clock.advance(0)

  expect(said.at(-1)).toMatchObject({ state: 'waiting', note: 'Shall I push?' })
})

test('a cleared chat drops the question it waited on', async ($, on) => {
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/acme' })
  const said = listen(on as never)

  await $.turn.start({ turnId: 'first' } as never)
  await $.turn.complete(ASKS as never)
  await $.classic.SessionStart({ source: 'clear' } as never)
  await clock.advance(0)

  expect(said.at(-1)?.state).toBe('idle')
  expect(said.at(-1)?.note).toBeUndefined()
})

test('a resume during a turn leaves the session working', async ($, on) => {
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/acme' })
  const said = listen(on as never)

  await $.turn.start({ turnId: 'first' } as never)
  await $.classic.SessionStart({ source: 'resume' } as never)
  await clock.advance(0)

  expect(said.at(-1)?.state).toBe('working')
})

const withdrawn = (on: never): unknown[] => {
  const hook = on as unknown as (name: string, handler: unknown) => void
  const taken: unknown[] = []
  hook('turn.complete', () => ({ text: '' }))
  hook('tool.run', () => ({ result: 'done', text: 'done' }))
  hook('session.id', () => ({ value: 'one' }))
  hook('session.cwd', () => ({ value: '/work/acme' }))
  hook('http.fetch', (_: unknown, event: { init: { body: string } }) => {
    const { params } = JSON.parse(event.init.body) as { params: { name: string; input: unknown } }
    if (params.name === 'withdraw-session-prompts') taken.push(params.input)
    return { value: { text: JSON.stringify({ result: {} }) } }
  })
  return taken
}

test('takes back a prompt once its call runs, and the rest when the turn ends', async ($, on) => {
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/acme' })
  const taken = withdrawn(on as never)

  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  await clock.advance(0)
  await $.turn.complete(ASKS as never)
  await clock.advance(0)

  expect(taken).toEqual([{ session: 'one', tool: 'Bash', input: { command: 'ls' } }, { session: 'one' }])
})
