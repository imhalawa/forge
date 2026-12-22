import { type Engine, expect, mock, test } from 'claude-code/testing'

const WORKTREE = '/r/.worktrees/PROJ-1-cart'
const REGISTRY = {
  parent: 'PROJ-1',
  plan: { parent: { key: 'PROJ-1', title: 'Discounts' }, prs: [{ pr: 'S1·1', subTask: 'PROJ-2', name: 'Discount on the cart', rules: [], criteria: [] }], tasks: [{ key: 'PROJ-2', title: 'Cart' }] },
  lanes: [{ id: 'wt-1', subTask: 'PROJ-2', pr: 'S1·1', branch: 'PROJ-1-cart', base: 'main', state: 'review', worktree: WORKTREE }],
}
const DIFF = 'diff --git a/cart.ts b/cart.ts\n--- a/cart.ts\n+++ b/cart.ts\n@@ -1 +1,2 @@\n one\n+two\n'
const PROPS = { bodyColumns: 60, scroll: { bodyRows: 20, offset: 0, contentRows: 0 } } as never
const paneOf = (requestId: string) => ({ plugin: 'forge', component: 'Pane', surface: 'terminal', requestId, props: PROPS }) as const

const LINK = ['open', 'http://127.0.0.1:4000/#key=a']

const world = (on: Parameters<typeof mock.clock>[0], answer: { drop?: string } = {}, isServed = false) => {
  const seen = { prompts: [] as string[], commands: [] as string[][], panes: [] as string[], toasts: [] as string[], diff: DIFF, staged: false, chats: [] as unknown[], queued: [] as { id: string; text: string }[], settled: [] as unknown[] }
  mock.store(on)
  mock.env(on, { HOME: '/home/sam' })
  mock.session(on)
  on('session.id', () => ({ value: 'chat' }) as never)
  const clock = mock.clock(on)
  on('tool.register', () => ({ value: undefined }) as never)
  on('session.start', (_$, event) => event as never)
  on('http.fetch', () => ({ deny: 'no server' }))
  on('mcp.call', (_$, event) => {
    const { tool, args } = event as unknown as { tool: string; args?: unknown }
    if (tool === 'review_prompt_done') { seen.queued = []; seen.settled.push(args) }
    if (tool === 'chat_put') seen.chats.push(args)
    const value = tool === 'run_stamps' ? [{ key: 'PROJ-1', mtimeMs: 1 }] : tool === 'status' ? { registry: REGISTRY, facts: {}, live: [], refreshAt: null } : tool === 'jira_get' ? { items: {} } : tool === 'web_link' && isServed ? { command: LINK } : tool === 'review_prompts' ? seen.queued : []
    return { value: { content: [{ type: 'text', text: JSON.stringify(value) }], isError: false } } as never
  })
  on('process.run', (_$, event) => {
    const argv = [...(event as unknown as { argv: string[] }).argv]
    seen.commands.push(argv)
    if (argv.includes('add') && !argv.includes('--intent-to-add')) seen.staged = true
    const stdout = argv.includes('status') ? `${seen.staged ? 'M ' : ' M'} cart.ts\0`
      : argv.includes('--numstat') ? '1\t0\tcart.ts\0'
        : argv.includes('diff') ? seen.diff
          : argv.includes('--show-current') ? 'main\n' : '/r/.git\n'
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } } as never
  })
  on('ui.open', (_$, event) => { seen.panes.push((event as unknown as { id: string }).id); return { value: { isPlaced: true } } as never })
  on('ui.toast', (_$, event) => { seen.toasts.push((event as unknown as { text: string }).text); return { value: undefined } as never })
  on('ui.panes', () => ({ value: seen.panes.map(id => ({ id, title: id, isShown: true, isFocused: false, isPlaced: true })) }) as never)
  on('prompt.submit', (_$, event) => { if (!event.text.startsWith('/forge')) seen.prompts.push(event.text); return (answer.drop ? answer : { text: event.text }) as never })
  return { seen, clock }
}

const opened = async ($: Engine) => {
  await $.session.start({ source: 'startup', cwd: '/r' } as never)
  await $.tool.call({ tool: 'mcp__forge__forge_track', keys: ['PROJ-1'] } as never)
  await $.prompt.submit({ text: '/forge PROJ-1' } as never)
  const tree = await $.ui.mount(paneOf('forge'))
  await tree.press({ key: 'open:PROJ-2' })
  return $.ui.mount(paneOf('forge-review'))
}

test('the review button opens the change here, and a comment goes to the chat as one prompt', async ($, on) => {
  const { seen } = world(on)
  const review = await opened($)
  expect(seen.toasts).toEqual([])
  expect(seen.panes).toContain('forge-review')
  expect(seen.commands.some(argv => argv[0] === 'open')).toBe(false)
  await review.pointer({ type: 'down', x: 4, y: 5, button: 'left' })
  for (const key of ['c', 'Why?', 'return']) await review.key({ key })
  expect((await review.find({ text: 'Why?', in: 'review' }))).toBeDefined()
  expect(seen.prompts).toEqual([])
  await review.key({ key: 'return' })
  await review.key({ key: 'return' })
  expect(seen.prompts).toHaveLength(1)
  expect(seen.prompts[0]).toContain('1. cart.ts, line 2\n   > two\n   Why?')
  expect(await review.find({ text: 'Why?', in: 'review' })).toBeUndefined()
})

test('the review opens in the browser, and what is sent there reaches the chat once', async ($, on) => {
  const { seen, clock } = world(on, {}, true)
  await $.session.start({ source: 'startup', cwd: '/r' } as never)
  await $.tool.call({ tool: 'mcp__forge__forge_track', keys: ['PROJ-1'] } as never)
  await $.prompt.submit({ text: '/forge PROJ-1' } as never)
  await (await $.ui.mount(paneOf('forge'))).press({ key: 'open:PROJ-2' })
  await clock.advance(100)
  expect(seen.toasts).toEqual([])
  expect(seen.commands).toContainEqual(LINK)
  expect(seen.panes).not.toContain('forge-review')
  seen.queued = [{ id: 'one', text: 'The review' }]
  await clock.advance(6_100)
  expect(seen.prompts).toEqual(['The review'])
  expect(seen.settled).toHaveLength(1)
  await $.tool.call({ tool: 'mcp__forge__forge_review', worktree: WORKTREE, inTerminal: true } as never)
  expect(seen.panes).toContain('forge-review')
})

test('the forge app opens from its row and from the tool', async ($, on) => {
  const { seen, clock } = world(on, {}, true)
  await $.session.start({ source: 'startup', cwd: '/r' } as never)
  await $.tool.call({ tool: 'mcp__forge__forge_track', keys: ['PROJ-1'] } as never)
  await $.prompt.submit({ text: '/forge PROJ-1' } as never)
  await (await $.ui.mount(paneOf('forge'))).press({ key: 'app:PROJ-1' })
  await clock.advance(100)
  expect(seen.commands.filter(command => command[0] === 'open')).toEqual([LINK])
  const answer = await $.tool.call({ tool: 'mcp__forge__forge_open', run: 'PROJ-1' } as never) as { isError?: boolean }
  expect(answer.isError).toBeFalsy()
  expect(seen.commands.filter(command => command[0] === 'open')).toEqual([LINK, LINK])
})

test('Claude opens the review with a tool, and only of a change forge knows', async ($, on) => {
  const { seen } = world(on)
  await opened($)
  seen.panes.length = 0
  const call = (worktree: string) => $.tool.call({ tool: 'mcp__forge__forge_review', worktree } as never) as Promise<{ isError?: boolean }>
  expect((await call('/etc')).isError).toBe(true)
  expect(seen.panes).toEqual([])
  expect((await call(WORKTREE)).isError).toBeFalsy()
  expect(seen.panes).toEqual(['forge-review'])
})

test('comments stay when the chat does not take them', async ($, on) => {
  world(on, { drop: 'busy' })
  const review = await opened($)
  await review.pointer({ type: 'down', x: 4, y: 5, button: 'left' })
  for (const key of ['c', 'Why?', 'return', 'return', 'return']) await review.key({ key })
  expect(await review.find({ text: 'Why?', in: 'review' })).toBeDefined()
})

test('a file is staged only as it was shown', async ($, on) => {
  const { seen } = world(on)
  const review = await opened($)
  seen.diff = DIFF.replace('+two', '+three')
  await review.key({ key: 's' })
  expect(seen.staged).toBe(false)
  expect(await review.find({ text: 'three', in: 'review' })).toBeDefined()
  await review.key({ key: 's' })
  expect(seen.staged).toBe(true)
})

test('the open review follows the worktree', async ($, on) => {
  const { seen, clock } = world(on)
  const review = await opened($)
  seen.diff = DIFF.replace('+two', '+three')
  await clock.advance(3_100)
  expect(await review.find({ text: 'three', in: 'review' })).toBeDefined()
})

test('tells the store when the chat works, waits and is done', async ($, on) => {
  const { seen, clock } = world(on)
  on('turn.start', (_$, event) => ({ turnId: event.turnId }))
  on('turn.complete', (_$, event) => ({ text: event.answer }))
  on('classic.Notification', () => ({}))
  await $.session.start({ source: 'startup', cwd: '/r' } as never)
  const told = async (work: Promise<unknown>) => { seen.chats.length = 0; await work; await clock.advance(1); return seen.chats }
  await clock.advance(1)
  const session = 'chat'
  expect(await told($.prompt.submit({ text: 'Sort the widgets' } as never))).toEqual([{ session, state: 'working', message: { role: 'you', text: 'Sort the widgets' } }])
  expect(await told($.prompt.submit({ text: 'done', origin: { kind: 'task-notification' } } as never))).toEqual([])
  expect(await told($.turn.start({ text: '', turnId: 'one' } as never))).toEqual([{ session, state: 'working' }])
  expect(await told($.turn.complete({ answer: 'x', turnId: 'two', agentId: 'helper', reason: 'answer', durationMs: 1, isAborted: false } as never))).toEqual([])
  expect(await told($.classic.Notification({ message: 'Claude needs your permission', notification_type: 'permission_prompt' } as never))).toEqual([{ session, state: 'waiting', note: 'Claude needs your permission' }])
  expect(await told($.turn.complete({ answer: 'Sorted.', turnId: 'one', reason: 'answer', durationMs: 1, isAborted: false } as never))).toEqual([{ session, state: 'idle', isDone: true, message: { role: 'claude', text: 'Sorted.' } }])
  expect(await told($.classic.Notification({ message: 'Claude is waiting', notification_type: 'idle_prompt' } as never))).toEqual([])
})
