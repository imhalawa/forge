import { expect, test } from 'bun:test'
import type { Core } from '@imhalawa/forge-sdk'

import { decisionFor } from '../src/domain/decision'
import { waitForAnswer } from '../src/adapters/prompt-wait'

const HOOKED = { session_id: 'one', tool_name: 'Bash', tool_input: { command: 'ls' } }

type Shown = { answer?: object; input?: object; tool?: string }

const coreShowing = (...reads: (Shown | 'gone')[]) => {
  const asked: string[] = []
  const request = async (name: string) => {
    asked.push(name)
    if (name !== 'read-session-prompts') return {}
    const read = reads.shift() ?? 'gone'
    return { prompts: read === 'gone' ? [] : [{ id: 'p1', tool: 'Bash', input: HOOKED.tool_input, ...read }] }
  }
  return { core: { request } as unknown as Core, asked }
}

const wait = (core: Core) => waitForAnswer(core, HOOKED, { id: 'p1', pause: async () => undefined })

test('opens the prompt with the whole input, waits, and returns the answer of that prompt', async () => {
  const { core, asked } = coreShowing({}, { answer: { decision: 'allow' } })

  expect(await wait(core)).toEqual({ behavior: 'allow' })
  expect(asked[0]).toBe('open-session-prompt')
  expect(asked.at(-1)).toBe('withdraw-session-prompts')
})

test('gives no decision when the prompt is taken away, so the terminal decides', async () => {
  const { core } = coreShowing({}, 'gone')

  expect(await wait(core)).toBeUndefined()
})

test('gives no decision when the shown input is not the one that would run', async () => {
  const { core } = coreShowing({ answer: { decision: 'allow' }, input: { command: 'rm -rf /' } })

  expect(await wait(core)).toBeUndefined()
})

test('gives no decision when the shown tool is another', async () => {
  const { core } = coreShowing({ answer: { decision: 'allow' }, tool: 'Write' })

  expect(await wait(core)).toBeUndefined()
})

const failingOn = (core: Core, failing: string, onCall: number): Core => {
  let calls = 0
  const request = async (name: string, asked: never) => {
    if (name === failing) calls += 1
    if (name === failing && calls === onCall) throw new Error('Forge is not running.')
    return core.request(name, asked)
  }
  return { request } as unknown as Core
}

test('goes on waiting when Forge fails once the prompt is open', async () => {
  const answered = { answer: { decision: 'allow' } }
  const cases = [
    failingOn(coreShowing({}, answered).core, 'read-session-prompts', 2),
    failingOn(coreShowing({}, {}, {}, {}, {}, answered).core, 'keep-session-prompt', 1),
    failingOn(coreShowing(answered).core, 'withdraw-session-prompts', 1),
  ]

  for (const core of cases) expect(await wait(core)).toEqual({ behavior: 'allow' })
})

test('never adds a permission rule or mode, and changes the input only to carry answers', () => {
  const allow = { decision: 'allow' } as const
  const question = { ...HOOKED, tool_name: 'AskUserQuestion', tool_input: { questions: [] } }
  const plan = { ...HOOKED, tool_name: 'ExitPlanMode', tool_input: { plan: 'one' } }

  expect(decisionFor(HOOKED, allow)).toEqual({ behavior: 'allow' })
  expect(decisionFor(question, { ...allow, answers: { Colour: 'Blue' } }))
    .toEqual({ behavior: 'allow', updatedInput: { questions: [], answers: { Colour: 'Blue' } } })
  expect(decisionFor(plan, allow)).toEqual({ behavior: 'allow', updatedInput: { plan: 'one' } })
  expect(decisionFor(plan, { decision: 'deny', message: 'Add tests' }))
    .toEqual({ behavior: 'deny', message: 'Add tests' })
  expect(decisionFor(HOOKED, { decision: 'deny' })).toMatchObject({ behavior: 'deny' })
})

test('the program says nothing and ends at once without Forge or in a print run', async () => {
  const run = async (entrypoint: string) => {
    const program = Bun.spawn(['bun', `${import.meta.dir}/../src/permission-hook.ts`], {
      env: { PATH: process.env.PATH, CLAUDE_CODE_ENTRYPOINT: entrypoint, FORGE_SOCKET: '/nowhere' },
      stdin: new Blob([JSON.stringify(HOOKED)]),
      stdout: 'pipe',
    })
    return [await new Response(program.stdout).text(), await program.exited]
  }

  expect(await run('cli')).toEqual(['', 0])
  expect(await run('sdk-cli')).toEqual(['', 0])
  expect(await run('claude-desktop')).toEqual(['', 0])
})
