import { afterAll, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { approve } from '../src/commands/approve-review'
import { changeComment, NOT_FREE } from '../src/commands/change-review-comment'
import { checkApproved } from '../src/commands/commit-staged-files'
import { reviewOf } from '../src/queries/read-review'
import { NO_SESSION, sendComments } from '../src/commands/send-review'
import { CHANGED_SINCE, COMMENTS_LEFT } from '../src/domain/approval'
import type { ChangedFile } from '../src/domain/changed-file'
import { FOLDER, madeUpReview } from './made-up-review'

const home = mkdtempSync(join(tmpdir(), 'forge-review-'))
process.env.FORGE_HOME = home
afterAll(() => rmSync(home, { recursive: true, force: true }))

const PATCH = '@@ -1,2 +1,2 @@\n keep\n-old\n+new\n'
const COUNTS = { additions: 1, deletions: 1, isBinary: false }
const widget: ChangedFile = {
  ...COUNTS, path: 'widget.txt', state: 'changed', isStaged: false, version: 'v1', patch: PATCH,
}
const session = { from: 'claude:abc', name: 'agent.works-on', to: `git:${FOLDER}`, by: 'claude', at: 1 }
const comment = { change: 'add' as const, path: 'widget.txt', line: 2, side: 'new' as const, text: 'Why new?' }

test('a comment is marked sent only after the send worked', async () => {
  const failing = madeUpReview({ files: [widget], links: [session], sendFails: true })
  await changeComment(failing.reviewed, comment)
  await expect(sendComments({ reviewed: failing.reviewed, commandId: 'a' })).rejects.toThrow('gone')
  expect((await reviewOf(failing.reviewed)).comments[0]!.isSent).toBeUndefined()

  const nobody = madeUpReview({ files: [widget] })
  await changeComment(nobody.reviewed, comment)
  await expect(sendComments({ reviewed: nobody.reviewed, commandId: 'a' })).rejects.toThrow(NO_SESSION)

  const { reviewed, asked, events } = madeUpReview({ files: [widget], links: [session] })
  const { comments } = await changeComment(reviewed, comment)
  expect(await sendComments({ reviewed, commandId: 'a' })).toEqual({ sent: 1 })

  const sent = asked.find(({ name }) => name === 'send-session-message')!
  expect(sent.address).toBe('claude:abc')
  expect((sent.input as { text: string }).text).toStartWith(
    'My review comments on "ACME-1-widget" (ACME-1), for the session that built it:\n\n' +
      '1. widget.txt, line 2\n   > new\n   Why new?\n\n',
  )
  expect(events).toEqual(['review-sent'])
  await expect(changeComment(reviewed, { change: 'delete', id: comments[0]!.id })).rejects.toThrow(NOT_FREE)
})

test('approval needs no unsent comment and the versions that were looked at', async () => {
  const other: ChangedFile = { ...COUNTS, path: 'other.txt', state: 'added', isStaged: true, version: 'v9' }
  const { reviewed, staged } = madeUpReview({ files: [widget, other] })
  const both = { 'widget.txt': 'v1', 'other.txt': 'v9' }

  await expect(approve(reviewed, { ...both, 'widget.txt': 'v0' })).rejects.toThrow(CHANGED_SINCE)
  await expect(approve(reviewed, { 'widget.txt': 'v1' })).rejects.toThrow(CHANGED_SINCE)

  const { comments } = await changeComment(reviewed, comment)
  await expect(approve(reviewed, both)).rejects.toThrow(COMMENTS_LEFT)
  expect(staged).toEqual([])

  await changeComment(reviewed, { change: 'delete', id: comments[0]!.id })
  await approve(reviewed, both)
  expect(staged).toEqual(['widget.txt', 'other.txt'])
})

test('a comment is outdated when its line no longer reads the same', async () => {
  const files = [{ ...widget }]
  const { reviewed } = madeUpReview({ files })
  await changeComment(reviewed, comment)
  expect((await reviewOf(reviewed)).comments[0]!.isOutdated).toBe(false)

  files[0]!.patch = PATCH.replace('+new', '+newer')
  expect((await reviewOf(reviewed)).comments[0]!.isOutdated).toBe(true)
})

test('a comment on a range quotes every line and the selected part, after add and edit', async () => {
  const { reviewed, asked } = madeUpReview({ files: [widget], links: [session] })
  const { comments } = await changeComment(reviewed, { ...comment, line: 1 })
  const { id } = comments[0]!

  const edited = await changeComment(reviewed, { change: 'edit', id, endLine: 2, code: 'ne' })
  expect(edited.comments[0]).toMatchObject({ line: 1, endLine: 2, code: 'ne', text: 'Why new?' })
  expect((await reviewOf(reviewed)).comments[0]!.isOutdated).toBe(false)

  await sendComments({ reviewed, commandId: 'c' })
  const sent = asked.find(({ name }) => name === 'send-session-message')!
  expect((sent.input as { text: string }).text).toContain(
    '1. widget.txt, lines 1-2\n   > keep\n   > new\n   On this part: ne\n   Why new?',
  )
})

test('only files you approved can be committed', async () => {
  const staged: ChangedFile = { ...widget, isStaged: true }
  const { reviewed } = madeUpReview({ files: [staged] })
  await expect(checkApproved(reviewed)).rejects.toThrow('did not approve')

  await approve(reviewed, { 'widget.txt': 'v1' })
  await checkApproved(reviewed)

  const changed = { ...reviewed, readFiles: async () => [{ ...staged, version: 'v2' }] }
  await expect(checkApproved(changed)).rejects.toThrow('did not approve')

  const committed = { ...reviewed, readFiles: async () => [] }
  await checkApproved(committed)
})
