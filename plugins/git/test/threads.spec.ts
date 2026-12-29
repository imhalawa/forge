import { problemsOf } from '../../../packages/sdk/src/json-schema'
import { expect, test } from 'bun:test'


import { approve } from '../src/commands/approve-review'
import { addComment, changeComment, input } from '../src/commands/change-review-comment'
import { reply } from '../src/commands/reply-review-comment'
import { sendComments } from '../src/commands/send-review'
import { THREADS_OPEN } from '../src/domain/approval'
import type { ChangedFile } from '../src/domain/changed-file'
import { output, reviewOf } from '../src/queries/read-review'
import { FOLDER, madeUpReview } from './made-up-review'

const PATCH = '@@ -1,2 +1,2 @@\n keep\n-old\n+new\n'
const widget: ChangedFile = {
  path: 'widget.txt', state: 'changed', isStaged: false, version: 'v1', patch: PATCH,
  additions: 1, deletions: 1, isBinary: false,
}
const linkOf = (from: string, at: number) =>
  ({ from, name: 'agent.works-on', to: `git:${FOLDER}`, by: 'claude', at })
const comment = { change: 'add' as const, path: 'widget.txt', line: 2, side: 'new' as const, text: 'Why new?' }
const sentTo = (asked: { name: string; address?: string; input?: unknown }[]) =>
  asked.filter(({ name }) => name === 'send-session-message')
    .map(({ address, input }) => ({ address, text: (input as { text: string }).text }))

const threaded = async () => {
  const made = madeUpReview({ files: [widget], links: [linkOf('claude:abc', 1)] })
  const { comments } = await changeComment(made.reviewed, { ...comment, send: true })
  return { ...made, id: comments[0]!.id }
}

test('a comment saved with send reaches the attached session as a waiting thread', async () => {
  const { reviewed, asked, events, id } = await threaded()

  expect((await reviewOf(reviewed))).toMatchObject({
    session: 'claude:abc', comments: [{ state: 'waiting', isSent: true }],
  })
  const [sent] = sentTo(asked)
  expect(sent!.address).toBe('claude:abc')
  expect(sent!.text).toContain('Why new?')
  expect(sent!.text).toContain(`reply-review-comment tool at the address git:${FOLDER}`)
  expect(sent!.text).toContain(`id ${id}`)
  expect(events).toContain('review-sent')
})

test('a failed send keeps the comment, unsent', async () => {
  const { reviewed } = madeUpReview({ files: [widget], links: [linkOf('claude:abc', 1)], sendFails: true })
  const { comments } = await changeComment(reviewed, { ...comment, send: true })

  expect(comments).toHaveLength(1)
  expect(comments[0]!.state).toBeUndefined()
  expect(comments[0]!.isSent).toBeUndefined()
})

test('the attached session does not change when a newer one appears', async () => {
  const links = [linkOf('claude:abc', 1)]
  const { reviewed, asked } = madeUpReview({ files: [widget], links })
  const { comments } = await changeComment(reviewed, { ...comment, send: true })
  links.push(linkOf('claude:def', 2))
  await changeComment(reviewed, { change: 'reply', id: comments[0]!.id, text: 'And?' })

  expect(sentTo(asked).map(sent => sent.address)).toEqual(['claude:abc', 'claude:abc'])
  expect(sentTo(asked)[1]!.text).toContain('And?')
})

test('a reply reopens a resolved thread', async () => {
  const { reviewed, id } = await threaded()

  expect((await changeComment(reviewed, { change: 'resolve', id })).comments[0]!.state).toBe('resolved')
  const { comments } = await changeComment(reviewed, { change: 'reply', id, text: 'One more' })
  expect(comments[0]!.state).toBe('waiting')
  expect(comments[0]!.replies!.at(-1)).toMatchObject({ from: 'you', text: 'One more' })
})

test('a reply that cannot be sent is refused and leaves the thread as it was', async () => {
  const { reviewed, id } = await threaded()
  const failing = { ...reviewed, core: { ...reviewed.core, request: async () => { throw new Error('gone') } } }

  await expect(changeComment(failing, { change: 'reply', id, text: 'Lost?' })).rejects.toThrow('gone')
  expect((await reviewOf(reviewed)).comments[0]!.replies).toBeUndefined()
})

test('approve is refused while a thread is not resolved', async () => {
  const { reviewed, id } = await threaded()

  await expect(approve(reviewed, { 'widget.txt': 'v1' })).rejects.toThrow(THREADS_OPEN)
  await changeComment(reviewed, { change: 'resolve', id })
  await approve(reviewed, { 'widget.txt': 'v1' })
})

test('a suggestion kept with send becomes a thread', async () => {
  const { reviewed, asked } = madeUpReview({ files: [widget], links: [linkOf('claude:abc', 1)] })
  await addComment(reviewed, comment, true)
  const { id } = (await reviewOf(reviewed)).comments[0]!
  expect(sentTo(asked)).toHaveLength(0)

  await changeComment(reviewed, { change: 'keep', id, send: true })
  expect((await reviewOf(reviewed)).comments[0]!.state).toBe('waiting')
  expect(sentTo(asked)[0]!.text).toContain(`id ${id}`)
})

test('a page send makes threads, a terminal send does not', async () => {
  const { reviewed } = madeUpReview({ files: [widget], links: [linkOf('claude:abc', 1)] })
  await changeComment(reviewed, comment)
  await sendComments({ reviewed, commandId: 'c', asThreads: true })
  await changeComment(reviewed, comment)
  await sendComments({ reviewed, commandId: 'd' })

  expect((await reviewOf(reviewed)).comments.map(one => one.state)).toEqual(['waiting', undefined])
})

test('with no session the comment is kept, unsent', async () => {
  const { reviewed, asked } = madeUpReview({ files: [widget] })
  const { comments } = await changeComment(reviewed, { ...comment, send: true })

  expect(comments[0]!.isSent).toBeUndefined()
  expect(sentTo(asked)).toHaveLength(0)
  expect((await reviewOf(reviewed)).session).toBeUndefined()
})

test('a thread whose file left the change list is still shown, so it can be resolved', async () => {
  const { reviewed, id } = await threaded()
  const reverted = { ...reviewed, readFiles: async () => [] }

  expect((await reviewOf(reverted)).comments.map(one => one.id)).toEqual([id])
  expect((await reviewOf(reverted)).files.map(file => file.path)).toEqual(['widget.txt'])
})

test('a threaded review matches its published shapes', async () => {
  const { reviewed, id } = await threaded()
  await changeComment(reviewed, { change: 'reply', id, text: 'And?' })
  const review = await reviewOf(reviewed)

  expect(problemsOf(review, output)).toEqual([])
  expect(problemsOf({ change: 'reply', id, text: 'And?', send: true }, input)).toEqual([])
})

test('an agent marks a thread working, then answers it', async () => {
  const { reviewed, id, events } = await threaded()
  const read = async () => (await reviewOf(reviewed)).comments[0]!

  await reply(reviewed, { id, state: 'working' })
  expect((await read()).state).toBe('working')
  expect((await read()).replies).toBeUndefined()

  await reply(reviewed, { id, state: 'answered', text: 'Because of the cache.' })
  expect((await read()).state).toBe('answered')
  expect((await read()).replies!.at(-1)).toMatchObject({ from: 'agent', text: 'Because of the cache.' })
  expect(events).toContain('review-thread-changed')
})

test('an agent cannot answer without a text, or in a closed or unknown thread', async () => {
  const { reviewed, id } = await threaded()

  await expect(reply(reviewed, { id, state: 'answered' })).rejects.toThrow('An answer needs a text.')
  await expect(reply(reviewed, { id: 'nope', state: 'working' })).rejects.toThrow('That thread is closed.')
  await changeComment(reviewed, { change: 'resolve', id })
  await expect(reply(reviewed, { id, state: 'working' })).rejects.toThrow('That thread is closed.')
  expect((await reviewOf(reviewed)).comments[0]!.state).toBe('resolved')
})
