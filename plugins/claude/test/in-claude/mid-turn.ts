import { expect, mock, test } from 'claude-code/testing'

type Asked = { name: string }

test('a busy session gets a waiting message once, on its own tool result', async ($, on) => {
  let waiting = [{ id: 1, text: 'Why new?' }]
  const submitted: unknown[] = []
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/acme' })
  on('session.start', (_, event) => ({ cwd: (event as { cwd: string }).cwd }) as never)
  on('turn.start', (_, event) => event as never)
  on('prompt.submit', (_, event) => {
    submitted.push(event)
    return { text: '' } as never
  })
  on('tool.call', () => ({ result: 'done', text: 'done' }) as never)
  on('session.id', () => ({ value: 'one' }) as never)
  on('session.cwd', () => ({ value: '/work/acme' }) as never)
  on('http.fetch', (_, event) => {
    const { init } = event as { init: { body: string } }
    const { params } = JSON.parse(init.body) as { params: Asked }
    if (params.name === 'confirm-message-handled') waiting = []
    const result = params.name === 'read-session-messages' ? { messages: waiting } : {}
    return { value: { text: JSON.stringify({ result }) } } as never
  })

  await $.session.start({ cwd: '/work/acme' } as never)
  await $.turn.start({ turnId: 'first' } as never)
  await clock.advance(1_500)
  const inSubAgent = await $.tool.call({ tool: 'Read', file_path: '/a', agentId: 'helper' } as never)
  const first = await $.tool.call({ tool: 'Read', file_path: '/a' } as never)
  const second = await $.tool.call({ tool: 'Read', file_path: '/a' } as never)

  expect(submitted).toHaveLength(0)
  expect(JSON.stringify(inSubAgent)).not.toContain('Why new?')
  expect(JSON.stringify(first)).toContain('Why new?')
  expect(JSON.stringify(second)).not.toContain('Why new?')
})

test('a message is submitted when no turn runs, even if a prompt never started one', async ($, on) => {
  const submitted: unknown[] = []
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/acme' })
  on('session.start', (_, event) => ({ cwd: (event as { cwd: string }).cwd }) as never)
  on('prompt.submit', (_, event) => {
    submitted.push(event)
    return { text: '' } as never
  })
  on('session.id', () => ({ value: 'two' }) as never)
  on('session.cwd', () => ({ value: '/work/acme' }) as never)
  on('http.fetch', (_, event) => {
    const { init } = event as { init: { body: string } }
    const { params } = JSON.parse(init.body) as { params: Asked }
    const result = params.name === 'read-session-messages' ? { messages: [{ id: 7, text: 'Still there?' }] } : {}
    return { value: { text: JSON.stringify({ result }) } } as never
  })

  await $.session.start({ cwd: '/work/acme' } as never)
  await $.prompt.submit({ text: '/help' } as never)
  const before = submitted.length
  await clock.advance(1_500)

  expect(submitted.length).toBeGreaterThan(before)
})
