import { afterEach, beforeEach, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database } from 'bun:sqlite'

import type { WebReview } from '../../types'
import { NO_COMMENTS, promptsFor, settlePrompt } from '../../src/server/review-drafts'
import { CHANGED_SINCE, CHAT_CLOSED, COMMENTS_LEFT, FILE_CHANGED, NO_CHAT, NOT_READY, NOTHING_TO_OPEN } from '../../src/server/review-actions'
import { startWeb } from '../../src/server/web'
import { connect, sessionSeen } from '../../src/server/store'

let folder: string
let worktree: string
let database: Database
let web: ReturnType<typeof startWeb>
let address: URL
let key: string

const git = (...argv: string[]) => Bun.spawnSync(['git', '-C', worktree, ...argv]).stdout.toString()
const post = (action: string, body: object = {}, headers: Record<string, string> = {}) =>
  fetch(new URL(`/api/${action}`, address), { method: 'POST', headers: { 'x-forge-key': key, ...headers }, body: JSON.stringify({ worktree, session: 'chat', ...body }) })
const review = async (action = 'review', body: object = {}) => await (await post(action, body)).json() as WebReview & { error?: string }
const COMMENT = { path: 'cart.ts', side: 'new', start: 2, end: 2, code: 'three', selected: 'hre', text: 'Why three?' }

const open = () => {
  web = startWeb(database, folder, { config: join(folder, 'config') })
  address = new URL(web.link({ worktree, session: 'chat' }).command.at(-1)!)
  key = new URLSearchParams(address.hash.slice(1)).get('key')!
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'forge-web-'))
  worktree = join(folder, 'acme-api')
  mkdirSync(worktree)
  git('init', '-q')
  git('config', 'user.email', 'sam@example.com')
  git('config', 'user.name', 'Sam')
  git('config', 'core.autocrlf', 'false')
  writeFileSync(join(worktree, 'cart.ts'), 'one\ntwo\n')
  git('add', '-A')
  git('commit', '-qm', 'base')
  writeFileSync(join(worktree, 'cart.ts'), 'one\nthree\n')
  writeFileSync(join(worktree, 'new.ts'), 'diff --git a/x b/x\n')
  database = connect(folder)
  const lane = { id: 'wt-1', subTask: 'PROJ-2', pr: 'S1·1', branch: 'PROJ-1-cart', base: 'main', state: 'review', worktree }
  database.run('insert into runs values(?,?,?)', ['PROJ-1', JSON.stringify({ parent: 'PROJ-1', lanes: [lane] }), 1])
  open()
})
afterEach(() => { web.stop(); database.close(true); rmSync(folder, { recursive: true, force: true }) })

test('shows every changed file with its own diff, and leaves no index copy behind', async () => {
  const { ticket, files } = await review()
  expect(ticket).toBe('PROJ-1')
  expect(files.map(file => [file.path, file.status])).toEqual([['cart.ts', 'modified'], ['new.ts', 'added']])
  expect(files[0]!.diff).toContain('+three')
  expect(files[1]!.diff).toContain('+diff --git a/x b/x')
  expect(readdirSync(folder).filter(name => name.endsWith('.index'))).toEqual([])
})

test('answers only its own page with the key, and only for a change forge knows', async () => {
  expect((await post('review', {}, { 'x-forge-key': 'wrong' })).status).toBe(403)
  expect((await post('review', {}, { host: 'evil.example' })).status).toBe(404)
  expect((await fetch(new URL('/api/review', address))).status).toBe(404)
  expect((await fetch(new URL('/../package.json', address))).status).toBe(404)
  expect((await post('review', { worktree: folder })).status).toBe(404)
  expect(() => web.link({ worktree: '/etc', session: 'chat' })).toThrow()
  if (process.platform !== 'win32') expect(statSync(join(folder, 'web.json')).mode & 0o777).toBe(0o600)
})

test('keeps the address and the key when the server starts again', () => {
  const before = address.href
  web.stop()
  open()
  expect(address.href).toBe(before)
})

test('the comments go to the open chat once, and leave the page only when it took them', async () => {
  sessionSeen(database, { id: 'chat', cwd: folder, ticket: 'PROJ-1' })
  expect((await review('comment', COMMENT)).files[0]!.comments).toEqual([expect.objectContaining({ text: 'Why three?', isOutdated: false, isSending: false })])
  expect((await review('send')).files[0]!.comments[0]!.isSending).toBe(true)
  expect((await review('send')).error).toBe(NO_COMMENTS)
  const [prompt] = promptsFor(database, 'chat')
  expect(prompt!.text).toContain('1. cart.ts, line 2\n   > three\n   On this part: hre\n   Why three?')
  expect(prompt!.text).toContain('Run forge:ship `comments wt-1`')
  settlePrompt(database, prompt!.id, false)
  const kept = (await review()).files[0]!.comments[0]!
  expect(kept.isSending).toBe(false)
  await review('send')
  settlePrompt(database, promptsFor(database, 'chat')[0]!.id, true)
  expect((await review()).files[0]!.comments).toEqual([])
})

test('a closed chat, or only the builder itself, keeps the comments', async () => {
  await review('comment', COMMENT)
  expect((await review('send')).error).toBe(CHAT_CLOSED)
  sessionSeen(database, { id: 'builder', cwd: worktree, ticket: 'PROJ-1' })
  expect((await review('send')).error).toBe(CHAT_CLOSED)
  sessionSeen(database, { id: 'other', cwd: folder, ticket: 'PROJ-1' })
  expect((await review()).isChatOpen).toBe(true)
  await review('send')
  expect(promptsFor(database, 'other')).toHaveLength(1)
  database.run('delete from sessions')
  expect((await review()).files[0]!.comments[0]!.isSending).toBe(false)
})

test('the chat that opened the page takes the comments, even after it moved into the worktree', async () => {
  sessionSeen(database, { id: 'other', cwd: folder, ticket: 'PROJ-1' })
  sessionSeen(database, { id: 'chat', cwd: worktree, ticket: 'PROJ-1' })
  await review('comment', COMMENT)
  await review('send')
  expect(promptsFor(database, 'chat')).toHaveLength(1)
})

test('a comment is edited, marked when its code changed, and deleted', async () => {
  const { id } = (await review('comment', COMMENT)).files[0]!.comments[0]!
  expect((await review('comment', { ...COMMENT, id, text: 'Why not two?' })).files[0]!.comments.map(comment => comment.text)).toEqual(['Why not two?'])
  writeFileSync(join(worktree, 'cart.ts'), 'one\nfour\n')
  expect((await review()).files[0]!.comments[0]!.isOutdated).toBe(true)
  expect((await review('discard', { id })).files[0]!.comments).toEqual([])
  expect((await post('comment', { ...COMMENT, start: 0 })).status).toBe(400)
})

test('stages a file only as it was shown', async () => {
  const { version } = (await review()).files[0]!
  writeFileSync(join(worktree, 'cart.ts'), 'one\nfour\n')
  expect((await review('stage', { path: 'cart.ts', version })).error).toBe(FILE_CHANGED)
  expect(git('diff', '--cached', '--name-only')).toBe('')
  const now = (await review()).files[0]!
  expect((await review('stage', { path: 'cart.ts', version: now.version })).files[0]!.staged).toBe('all')
  expect(git('diff', '--cached', '--name-only')).toBe('cart.ts\n')
})

test('serves the built page', async () => {
  for (const font of ['/geist.woff2', '/geist-mono.woff2']) expect((await fetch(new URL(font, address))).headers.get('content-type')).toBe('font/woff2')
  for (const path of ['/', '/app.js', '/app.css']) expect((await fetch(new URL(path, address))).status).toBe(200)
  expect(existsSync(join(import.meta.dir, '..', '..', 'web', 'dist', 'app.js'))).toBe(true)
  expect(readFileSync(join(import.meta.dir, '..', '..', 'web', 'dist', 'index.html'), 'utf8')).toContain('/app.js')
})

test('an approval stages what was shown and asks the chat to open the pull request', async () => {
  const { files } = await review()
  expect((await review('approve', { files, isEverything: true })).error).toBe(NO_CHAT)
  sessionSeen(database, { id: 'chat', cwd: folder })
  expect((await review('approve', { files })).error).toBe(NOTHING_TO_OPEN)
  writeFileSync(join(worktree, 'cart.ts'), 'one\nfour\n')
  expect((await review('approve', { files, isEverything: true })).error).toBe(CHANGED_SINCE)
  expect(git('diff', '--cached', '--name-only')).toBe('')
  const shown = await review()
  expect((await review('approve', { files: shown.files, isEverything: true })).error).toBeUndefined()
  expect(git('diff', '--cached', '--name-only')).toBe('cart.ts\nnew.ts\n')
  const [prompt] = promptsFor(database, 'chat')
  expect(prompt!.text).toContain('forge:ship `approved wt-1` for PROJ-1')
  expect(prompt!.text).toContain('- cart.ts\n- new.ts')
})

test('an approval of the staged files leaves the others out', async () => {
  sessionSeen(database, { id: 'chat', cwd: folder })
  const [cart] = (await review()).files
  const { files } = await review('stage', { path: 'cart.ts', version: cart!.version })
  expect((await review('approve', { files })).error).toBeUndefined()
  expect(git('diff', '--cached', '--name-only')).toBe('cart.ts\n')
  expect(promptsFor(database, 'chat')[0]!.text).not.toContain('new.ts')
})

test('no approval while comments are open or the change is being built', async () => {
  sessionSeen(database, { id: 'chat', cwd: folder })
  const { files } = await review('comment', COMMENT)
  expect((await review('approve', { files, isEverything: true })).error).toBe(COMMENTS_LEFT)
  database.run("update runs set registry=replace(registry, '\"review\"', '\"building\"')")
  expect((await review('approve', { files, isEverything: true })).error).toBe(NOT_READY)
  expect(promptsFor(database, 'chat')).toEqual([])
})
