import { problemsOf } from '../../../packages/sdk/src/json-schema'
import { expect, test } from 'bun:test'

import { changeComment } from '../src/commands/change-review-comment'
import { reply } from '../src/commands/reply-review-comment'
import { sendComments } from '../src/commands/send-review'
import { output, reviewOf } from '../src/queries/read-review'
import { madeUpReview } from './made-up-review'
import { comment, linkOf, sentTo, threaded, widget } from './made-up-thread'

test('a session that cannot be woken gives way to the newest one, and only a working one is kept', async () => {
  const links = [linkOf('claude:abc', 1)]
  const gone: string[] = []
  const { reviewed, asked } = madeUpReview({ files: [widget], links, gone })
  const { comments } = await changeComment(reviewed, { ...comment, send: true })
  gone.push('claude:abc')
  links.push(linkOf('claude:def', 2))
  await changeComment(reviewed, { change: 'reply', id: comments[0]!.id, text: 'And?' })
  await changeComment(reviewed, { change: 'reply', id: comments[0]!.id, text: 'Still?' })

  expect(sentTo(asked).map(sent => sent.address)).toEqual(['claude:abc', 'claude:abc', 'claude:def', 'claude:def'])
  expect((await reviewOf(reviewed)).session).toBe('claude:def')
})

test('a session that never worked is not attached', async () => {
  const { reviewed } = madeUpReview({ files: [widget], links: [linkOf('claude:abc', 1)], sendFails: true })
  const moved = [linkOf('claude:abc', 1)]
  await changeComment(reviewed, { ...comment, send: true })
  const next = { ...reviewed, core: { ...reviewed.core, links: async () => [...moved, linkOf('claude:def', 2)] } }

  expect((await reviewOf(next)).session).toBe('claude:def')
})

test('a thread resolved while a reply is sending stays resolved', async () => {
  let during: () => Promise<unknown> = async () => {}
  const { reviewed } = madeUpReview({ files: [widget], links: [linkOf('claude:abc', 1)], onSend: () => during() })
  const { comments } = await changeComment(reviewed, { ...comment, send: true })
  const id = comments[0]!.id
  during = () => changeComment(reviewed, { change: 'resolve', id })
  await changeComment(reviewed, { change: 'reply', id, text: 'Thanks' })

  expect((await reviewOf(reviewed)).comments[0]).toMatchObject({ state: 'resolved', replies: [{ text: 'Thanks' }] })
})

test('an answer that comes before the send returns is not overwritten', async () => {
  let during: () => Promise<unknown> = async () => {}
  const made = madeUpReview({ files: [widget], links: [linkOf('claude:abc', 1)], onSend: () => during() })
  during = async () => {
    const { id } = (await reviewOf(made.reviewed)).comments[0]!
    await reply(made.reviewed, { id, state: 'answered', text: 'Fast.' })
  }
  await changeComment(made.reviewed, { ...comment, send: true })

  expect((await reviewOf(made.reviewed)).comments[0]).toMatchObject({ state: 'answered', isSent: true })
})

test('two writes to one thread at once keep both', async () => {
  const { reviewed, id } = await threaded()
  const answering = reply(reviewed, { id, state: 'answered', text: 'Done.' })
  const resolving = changeComment(reviewed, { change: 'resolve', id })
  await Promise.all([answering, resolving])

  expect((await reviewOf(reviewed)).comments[0]).toMatchObject({ state: 'resolved', replies: [{ text: 'Done.' }] })
})

test('a comment that could not be sent says why, until it is sent', async () => {
  const gone = ['claude:abc']
  const { reviewed } = madeUpReview({ files: [widget], links: [linkOf('claude:abc', 1)], gone })
  const { comments } = await changeComment(reviewed, { ...comment, send: true })
  expect(comments[0]!.problem).toBe('the session is gone')
  expect(problemsOf(await reviewOf(reviewed), output)).toEqual([])

  gone.length = 0
  await sendComments({ reviewed, commandId: 'e', asThreads: true })
  expect((await reviewOf(reviewed)).comments[0]!.problem).toBeUndefined()
})

test('an answer to an older message leaves the newer reply waiting', async () => {
  const { reviewed, asked, id } = await threaded()
  await changeComment(reviewed, { change: 'reply', id, text: 'And this?' })
  await reply(reviewed, { id, state: 'answered', text: 'About the first.' })
  expect((await reviewOf(reviewed)).comments[0]!.state).toBe('waiting')

  const to = (await reviewOf(reviewed)).comments[0]!.replies![0]!.id
  expect(sentTo(asked)[1]!.text).toContain(`to "${to}"`)
  await reply(reviewed, { id, state: 'answered', text: 'About the second.', to })
  expect((await reviewOf(reviewed)).comments[0]!.state).toBe('answered')
})
