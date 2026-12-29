import { expect, mock, test } from 'claude-code/testing'

type Asked = { name: string }

type State = {
  waiting: { id: number; text: string }[]
  submitted: unknown[]
  stopReason?: null
}

type Step = {
  turnId: string
  index: number
}

const busy = (on: never, state: State, drop?: string) => {
  const hook = on as unknown as (name: string, handler: unknown) => void
  hook('session.start', (_: unknown, event: { cwd: string }) => ({ cwd: event.cwd }))
  hook('turn.start', (_: unknown, event: unknown) => event)
  hook('turn.complete', () => ({ text: '' }))
  hook('turn.step', async function* (_: unknown, step: Step) {
    const stopReason = state.stopReason === null ? null : 'end_turn'
    return { turnId: step.turnId, index: step.index, answer: '', toolUses: [], stopReason }
  })
  hook('prompt.submit', (_: unknown, event: unknown) => {
    state.submitted.push(event)
    return drop ? { drop } : { text: '' }
  })
  hook('tool.call', () => ({ result: 'done', text: 'done' }))
  hook('session.id', () => ({ value: 'one' }))
  hook('session.cwd', () => ({ value: '/work/acme' }))
  hook('http.fetch', (_: unknown, event: { init: { body: string } }) => {
    const { params } = JSON.parse(event.init.body) as { params: Asked }
    if (params.name === 'confirm-message-handled') state.waiting = []
    const result = params.name === 'read-session-messages' ? { messages: state.waiting } : {}
    return { value: { text: JSON.stringify({ result }) } }
  })
}

test('a busy session gets a waiting message once, confirmed only when the model has it', async ($, on) => {
  const state = { waiting: [{ id: 1, text: 'Why new?' }], submitted: [] as unknown[] }
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/acme' })
  busy(on as never, state)

  await $.session.start({ cwd: '/work/acme' } as never)
  await $.turn.start({ turnId: 'first' } as never)
  await clock.advance(1_500)
  const inSubAgent = await $.tool.call({ tool: 'Read', file_path: '/a', agentId: 'helper' } as never)
  const first = await $.tool.call({ tool: 'Read', file_path: '/a' } as never)
  const second = await $.tool.call({ tool: 'Read', file_path: '/a' } as never)
  await clock.advance(1_500)
  const beforeTheModel = state.waiting.length
  const step = { turnId: 'first', index: 1, model: 'made-up', messageCount: 1 }
  for await (const _chunk of $.turn.step(step as never)) continue
  await clock.advance(1_500)

  expect(state.submitted).toHaveLength(0)
  expect(JSON.stringify(inSubAgent)).not.toContain('Why new?')
  expect(JSON.stringify(first)).toContain('Why new?')
  expect(JSON.stringify(second)).not.toContain('Why new?')
  expect(beforeTheModel).toBe(1)
  expect(state.waiting).toHaveLength(0)
})

test('a message the model never got is submitted after the turn stops', async ($, on) => {
  const state = { waiting: [{ id: 3, text: 'Stop there?' }], submitted: [] as unknown[], stopReason: null }
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/acme' })
  busy(on as never, state)

  await $.session.start({ cwd: '/work/acme' } as never)
  await $.turn.start({ turnId: 'first' } as never)
  await $.tool.call({ tool: 'Read', file_path: '/a' } as never)
  const cut = { turnId: 'first', index: 1, model: 'made-up', messageCount: 1 }
  for await (const _chunk of $.turn.step(cut as never)) continue
  await $.turn.complete({ turnId: 'first', reason: 'aborted', answer: '' } as never)
  await clock.advance(1_500)

  expect(state.submitted.length).toBeGreaterThan(0)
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

test('a message refused because the user stopped the session waits, and is tried again', async ($, on) => {
  const state = { waiting: [{ id: 9, text: 'After the stop?' }], submitted: [] as unknown[] }
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/acme' })
  busy(on as never, state, 'the session was stopped and nobody has sent input since')

  await $.session.start({ cwd: '/work/acme' } as never)
  await clock.advance(1_500)
  await clock.advance(1_500)
  await clock.advance(1_500)

  expect(state.waiting).toHaveLength(1)
  expect(state.submitted.length).toBeGreaterThan(1)
})
