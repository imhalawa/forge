import { expect, mock, test } from 'claude-code/testing'

const TREE = {
  roots: [
    {
      address: 'jira:ACME-1',
      node: { label: 'ACME-1 Sell widgets', kind: 'story', state: 'In progress', tone: 'active' },
      children: [],
    },
  ],
}
const ANSWERS: Record<string, unknown> = { 'events.last': 7, 'request': TREE, 'events': [] }
const PANE = { plugin: 'forge-mod', component: 'Pane', requestId: 'forge-mod', props: { bodyColumns: 80 } } as const
const SURFACES = ['terminal', 'desktop'] as const

for (const surface of SURFACES) {
  test(`draws the tree in the ${surface}`, async ($, on) => {
    mock.clock(on)
    mock.env(on, { HOME: '/home/acme' })
    on('ui.invalidate', () => ({ value: undefined }) as never)
    on('http.fetch', (_, event) => {
      const { method } = JSON.parse(String((event as { init?: { body?: string } }).init?.body)) as { method: string }
      const text = JSON.stringify({ result: ANSWERS[method] })
      return { value: { ok: true, status: 200, text } } as never
    })

    await (await $.ui.mount({ ...PANE, surface } as never)).unmount()
    const shown = await $.ui.mount({ ...PANE, surface } as never)
    expect(JSON.stringify(await shown.drawn())).toContain('ACME-1 Sell widgets')
  })
}
