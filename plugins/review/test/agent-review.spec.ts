import { expect, test } from 'bun:test'

import { approve } from '../src/commands/approve-review'
import { askForReview } from '../src/commands/ask-agent-review'
import { changeComment } from '../src/commands/change-review-comment'
import { sendComments } from '../src/commands/send-review'
import { suggest } from '../src/commands/suggest-review-comment'
import type { ChangedFile } from '../src/domain/changed-file'
import { reviewOf } from '../src/queries/read-review'
import { FOLDER, madeUpReview } from './made-up-review'

const widget: ChangedFile = {
  path: 'widget.txt', state: 'changed', isStaged: false, version: 'v1', additions: 1, deletions: 1, isBinary: false,
  patch: '@@ -1,2 +1,2 @@\n keep\n-old\n+new\n',
}
const worksOn = (from: string, at: number) => ({ from, name: 'agent.works-on', to: `git:${FOLDER}`, by: 'claude', at })
const suggestion = { path: 'widget.txt', line: 2, text: 'No test covers this.' }

test('a suggested comment is sent only after you keep it, and does not block approval', async () => {
  const { reviewed, events } = madeUpReview({ files: [widget] })
  await suggest(reviewed, suggestion)
  const [suggested] = (await reviewOf(reviewed)).comments

  expect(suggested).toMatchObject({ isSuggested: true, code: 'new' })
  expect(events).toEqual(['review-comment-suggested'])
  await expect(sendComments({ reviewed, commandId: 'a' })).rejects.toThrow('no comments')
  await approve(reviewed, { 'widget.txt': 'v1' })

  await changeComment(reviewed, { change: 'keep', id: suggested!.id })
  expect((await reviewOf(reviewed)).comments[0]!.isSuggested).toBeUndefined()
  await expect(approve(reviewed, { 'widget.txt': 'v1' })).rejects.toThrow()
})

test('comments go to the agent that built the change, not to the one that reviewed it', async () => {
  const links = [worksOn('claude:builder', 1), worksOn('claude:reviewer', 2)]
  const { reviewed, asked } = madeUpReview({ files: [widget], links })

  expect(await askForReview(reviewed, 'a')).toEqual({ address: 'claude:reviewer' })
  await changeComment(reviewed, { change: 'add', ...suggestion })
  await sendComments({ reviewed, commandId: 'b' })

  const started = asked.find(({ name }) => name === 'start-session')!
  expect((started.input as { brief: string }).brief).toContain(`git:${FOLDER}`)
  expect(asked.find(({ name }) => name === 'send-session-message')!.address).toBe('claude:builder')
})

const reviewPrompt = 'send-session-message'

test('asking again goes to the same review session, with what is open and what is resolved', async () => {
  const { reviewed, asked } = madeUpReview({ files: [widget] })
  await askForReview(reviewed, 'a')
  await suggest(reviewed, suggestion)

  expect(await askForReview(reviewed, 'b')).toEqual({ address: 'claude:reviewer' })

  expect(asked.filter(({ name }) => name === 'start-session')).toHaveLength(1)
  const sent = asked.find(({ name }) => name === reviewPrompt)!
  expect(sent.address).toBe('claude:reviewer')
  expect((sent.input as { text: string }).text).toContain('widget.txt:2 (suggested, not decided yet)')
  expect((sent.input as { text: string }).text).toContain('got worse')
})

test('a review session that cannot be reached is replaced', async () => {
  const { reviewed, asked } = madeUpReview({ files: [widget], gone: ['claude:reviewer'] })
  await askForReview(reviewed, 'a')
  await askForReview(reviewed, 'b')

  expect(asked.filter(({ name }) => name === 'start-session')).toHaveLength(2)
})
