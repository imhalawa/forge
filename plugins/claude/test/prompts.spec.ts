import { describe, expect, test } from 'bun:test'

import answer, * as answering from '../src/commands/answer-session-prompt'
import keep from '../src/commands/keep-session-prompt'
import open from '../src/commands/open-session-prompt'
import withdraw from '../src/commands/withdraw-session-prompts'
import { QUIET_SECONDS, summaryOf } from '../src/domain/prompt'
import readPrompts from '../src/queries/read-session-prompts'
import { fakeCore } from './fake-core'

const ADDRESS = 'claude:one'
const BASH = { session: 'one', prompt: 'p1', tool: 'Bash', input: { command: 'rm -rf build' } }
const QUESTION = {
  session: 'one', prompt: 'q1', tool: 'AskUserQuestion',
  input: { questions: [{ question: 'Which colour?' }] },
}

const setup = async (...opened: object[]) => {
  const fake = fakeCore()
  const asked = (input: object) => ({ core: fake.core, address: ADDRESS, input, settings: {} }) as never
  for (const one of opened) await open(asked(one))
  const shown = async () => (await readPrompts(asked({}))).prompts
  const say = (prompt: string, said: object) => answer(asked({ prompt, ...said }))
  return { ...fake, asked, shown, say }
}

describe('answering a prompt', () => {
  test('answers exactly the one prompt named, and tells Activity', async () => {
    const { say, shown, commits } = await setup(BASH, { ...BASH, prompt: 'p2' })

    await say('p2', { decision: 'allow' })

    const answers = (await shown()).map(one => [one.id, one.answer, one.isOpen])
    expect(answers).toEqual([['p1', undefined, true], ['p2', { decision: 'allow' }, false]])
    const event = commits.at(-1)?.events?.[0]
    expect(event).toMatchObject({ name: 'session-prompt-answered', address: ADDRESS })
    expect(event?.data).toEqual({ text: 'Approved from the page, Bash: rm -rf build', show: ['activity'] })
  })

  test('refuses a prompt that is gone, answered, or whose hook went quiet', async () => {
    const { say, documents, asked } = await setup(BASH, { ...BASH, prompt: 'p2' })

    await expect(say('nope', { decision: 'allow' })).rejects.toMatchObject({ code: 'refused' })
    await say('p1', { decision: 'deny' })
    await expect(say('p1', { decision: 'allow' })).rejects.toMatchObject({ code: 'refused' })

    const stored = documents.get('prompts one/p2') as { seenAt: number }
    documents.set('prompts one/p2', { ...stored, seenAt: stored.seenAt - QUIET_SECONDS - 1 })
    await expect(say('p2', { decision: 'allow' })).rejects.toMatchObject({ code: 'refused' })

    await keep(asked(BASH))
    await keep(asked({ ...BASH, prompt: 'p2' }))
    await say('p2', { decision: 'allow' })
  })

  test('refuses a second prompt under the same id, so the shown input cannot be swapped', async () => {
    const { asked, shown } = await setup(BASH)

    await expect(open(asked({ ...BASH, input: { command: 'ls' } }))).rejects.toMatchObject({ code: 'refused' })
    expect((await shown())[0]?.input).toEqual(BASH.input)
  })

  test('takes one answer for every question, and answers for nothing else', async () => {
    const { say } = await setup(BASH, QUESTION)
    const refused = { code: 'invalid-input' }

    await expect(say('q1', { decision: 'allow' })).rejects.toMatchObject(refused)
    await expect(say('q1', { decision: 'allow', answers: { Other: 'x' } })).rejects.toMatchObject(refused)
    await expect(say('p1', { decision: 'allow', answers: { 'Which colour?': 'x' } })).rejects.toMatchObject(refused)
    await say('q1', { decision: 'allow', answers: { 'Which colour?': 'Blue' } })
  })

  test('words a question and a plan as what they are in Activity', () => {
    const at = { id: 'x', isFromSubAgent: false, at: 0, seenAt: 0 }
    const question = { ...at, tool: 'AskUserQuestion', input: QUESTION.input }
    const plan = { ...at, tool: 'ExitPlanMode', input: { plan: 'one' } }

    expect(summaryOf(question, { decision: 'allow' })).toBe('Answered from the page: Which colour?')
    expect(summaryOf(plan, { decision: 'allow' })).toBe('Approved the plan from the page')
    expect(summaryOf(plan, { decision: 'deny' })).toBe('Sent back the plan from the page')
  })

  test('has no way to carry a rule, a mode or a changed command', () => {
    expect(Object.keys(answering.input.properties as object)).toEqual(['prompt', 'decision', 'message', 'answers'])
  })

  test('is for the web page only, and no agent gets a tool for it', () => {
    expect(answering.pageOnly).toBe(true)
    expect('forAgents' in answering).toBe(false)
  })
})

describe('withdrawing a prompt', () => {
  const ids = async (shown: () => Promise<{ id: string }[]>) => (await shown()).map(one => one.id)

  test('takes back the one the terminal answered, matched by tool and input', async () => {
    const other = { ...BASH, prompt: 'p2', input: { command: 'ls' } }
    const { asked, shown } = await setup(BASH, other)

    await withdraw(asked({ session: 'one', tool: 'Bash', input: { command: 'ls' } }))

    expect(await ids(shown)).toEqual(['p1'])
  })

  test('at the end of a turn leaves the prompts of sub-agents', async () => {
    const { asked, shown } = await setup(BASH, { ...BASH, prompt: 'p2', isFromSubAgent: true })

    await withdraw(asked({ session: 'one' }))

    expect(await ids(shown)).toEqual(['p2'])
  })
})
