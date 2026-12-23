import { afterAll, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { approve, CHANGED_SINCE, COMMENTS_LEFT } from '../src/approve'
import { changeComment, NOT_FREE } from '../src/comment'
import { readReview } from '../src/read'
import { NO_SESSION, sendComments } from '../src/send'
import type { ChangedFile } from '../src/types'
import { madeUpCore } from './core'

const home = mkdtempSync(join(tmpdir(), 'forge-review-'))
process.env.FORGE_HOME = home
afterAll(() => rmSync(home, { recursive: true, force: true }))

const FOLDER = '/acme/acme-api'
const PATCH = '@@ -1,2 +1,2 @@\n keep\n-old\n+new\n'
const widget: ChangedFile = { path: 'widget.txt', state: 'changed', isStaged: false, version: 'v1', patch: PATCH }
const session = { from: 'claude:abc', name: 'agent.works-on', to: `git:${FOLDER}`, by: 'claude', at: 1 }
const comment = { change: 'add' as const, path: 'widget.txt', line: 2, side: 'new' as const, text: 'Why new?' }

test('a comment is marked sent only after the send worked', async () => {
  const failing = madeUpCore({ files: [widget], links: [session], sendFails: true })
  await changeComment(failing.core, FOLDER, comment)
  await expect(sendComments({ core: failing.core, folder: FOLDER, actionId: 'a' })).rejects.toThrow('gone')
  expect((await readReview(failing.core, FOLDER)).comments[0]!.isSent).toBeUndefined()

  const nobody = madeUpCore({ files: [widget] })
  await changeComment(nobody.core, FOLDER, comment)
  await expect(sendComments({ core: nobody.core, folder: FOLDER, actionId: 'a' })).rejects.toThrow(NO_SESSION)

  const { core, asked, events } = madeUpCore({ files: [widget], links: [session] })
  const { comments } = await changeComment(core, FOLDER, comment)
  expect(await sendComments({ core, folder: FOLDER, actionId: 'a' })).toEqual({ sent: 1 })

  const sent = asked.find(({ contract }) => contract === 'send-session-message')!
  expect(sent.address).toBe('claude:abc')
  expect((sent.input as { text: string }).text).toStartWith(
    'My review comments on "ACME-1-widget" (ACME-1), for the session that built it:\n\n' +
      '1. widget.txt, line 2\n   > new\n   Why new?\n\n',
  )
  expect(events).toEqual(['review-sent'])
  await expect(changeComment(core, FOLDER, { change: 'delete', id: comments[0]!.id })).rejects.toThrow(NOT_FREE)
})

test('approval needs no unsent comment and the versions that were looked at', async () => {
  const other: ChangedFile = { path: 'other.txt', state: 'added', isStaged: true, version: 'v9' }
  const { core, asked } = madeUpCore({ files: [widget, other] })
  const request = { core, folder: FOLDER, actionId: 'b' }
  const both = { 'widget.txt': 'v1', 'other.txt': 'v9' }

  await expect(approve({ ...request, versions: { ...both, 'widget.txt': 'v0' } })).rejects.toThrow(CHANGED_SINCE)
  await expect(approve({ ...request, versions: { 'widget.txt': 'v1' } })).rejects.toThrow(CHANGED_SINCE)

  const { comments } = await changeComment(core, FOLDER, comment)
  await expect(approve({ ...request, versions: both })).rejects.toThrow(COMMENTS_LEFT)
  expect(asked.filter(({ contract }) => contract === 'stage-file')).toEqual([])

  await changeComment(core, FOLDER, { change: 'delete', id: comments[0]!.id })
  await approve({ ...request, versions: both })
  expect(asked.filter(({ contract }) => contract === 'stage-file')).toHaveLength(2)
})

test('a comment is outdated when its line no longer reads the same', async () => {
  const files = [{ ...widget }]
  const { core } = madeUpCore({ files })
  await changeComment(core, FOLDER, comment)
  expect((await readReview(core, FOLDER)).comments[0]!.isOutdated).toBe(false)

  files[0]!.patch = PATCH.replace('+new', '+newer')
  expect((await readReview(core, FOLDER)).comments[0]!.isOutdated).toBe(true)
})

test('a comment on a range quotes every line and the selected part, after add and edit', async () => {
  const { core, asked } = madeUpCore({ files: [widget], links: [session] })
  const { comments } = await changeComment(core, FOLDER, { ...comment, line: 1 })
  const { id } = comments[0]!

  const edited = await changeComment(core, FOLDER, { change: 'edit', id, endLine: 2, code: 'ne' })
  expect(edited.comments[0]).toMatchObject({ line: 1, endLine: 2, code: 'ne', text: 'Why new?' })
  expect((await readReview(core, FOLDER)).comments[0]!.isOutdated).toBe(false)

  await sendComments({ core, folder: FOLDER, actionId: 'c' })
  const sent = asked.find(({ contract }) => contract === 'send-session-message')!
  expect((sent.input as { text: string }).text).toContain(
    '1. widget.txt, lines 1-2\n   > keep\n   > new\n   On this part: ne\n   Why new?',
  )
})
