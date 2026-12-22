import type { Database } from 'bun:sqlite'
import { chmodSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import type { Change, Draft, Registries, WebReview } from '../../types'
import { readAllDiffs, readDiff, readFiles, type RunGit, toggleStaged } from '../adapters/git/worktree-diff'
import { TOOL_PATH } from '../adapters/github/github'
import { isObject, isText, type JsonObject } from '../scripts/json'
import { changeAt, hasPlace, isOutdated, withDraftedFiles } from '../state/review'
import { editorCommand } from '../views/text'
import { chatFor, draftsIn, dropDraft, queuePrompt, releaseLostPrompts, saveDraft } from './review-drafts'

const HOST = '127.0.0.1'
const KEY_HEADER = 'x-forge-key'
const DIFF_LIMIT = 400_000
const BODY_LIMIT = 2_000_000
const PAGE = join(import.meta.dir, '..', '..', 'web', 'dist')
const PAGE_FILES: Record<string, { file: string; type: string }> = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8' },
  '/app.css': { file: 'app.css', type: 'text/css; charset=utf-8' },
}
const SAFE_HEADERS = {
  'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
}
const OPENERS: Partial<Record<NodeJS.Platform, string[]>> = { darwin: ['open'], win32: ['rundll32', 'url.dll,FileProtocolHandler'] }

export const FILE_CHANGED = 'This file changed since you looked. Read it again, then stage it.'
export const CHAT_CLOSED = 'The forge chat is closed. Open it, then send again. Your comments are kept.'

class Refusal extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

const run: RunGit = async (argv, init) => {
  const child = Bun.spawn([...argv], { env: { ...process.env, PATH: `${TOOL_PATH}:${process.env.PATH ?? ''}`, ...init?.env }, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' })
  const [stdout, stderr] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
  return { exitCode: await child.exited, stdout, stderr }
}

const versionOf = (diff: string, note: string) => Bun.hash(`${note}\n${diff}`).toString(36)

const changeOf = (database: Database, worktree: string): Change & { state: string } => {
  const rows = database.query<{ key: string; registry: string }, []>('select key, registry from runs').all()
  const files = Object.fromEntries(rows.map(({ key, registry }) => [key, { registry: JSON.parse(registry) }])) as Registries['files']
  const change = changeAt({ files } as Registries, worktree)
  if (!change) throw new Refusal(`Forge has no change in ${worktree}.`, 404)
  return { ...change, state: files[change.ticket]!.registry.lanes.find(lane => lane.id === change.lane)!.state }
}

const withIndexCopy = async <Result>(directory: string, work: (copy: string) => Promise<Result>): Promise<Result> => {
  const copy = join(directory, `review-${crypto.randomUUID()}.index`)
  try { return await work(copy) } finally { rmSync(copy, { force: true }) }
}

const readReview = async (database: Database, directory: string, worktree: string, session: string): Promise<WebReview> => {
  const change = changeOf(database, worktree)
  const { found, diffs } = await withIndexCopy(directory, async copy => {
    const found = await readFiles(run, worktree, copy)
    return { found, diffs: await readAllDiffs(run, worktree, copy, found, DIFF_LIMIT) }
  })
  releaseLostPrompts(database)
  const drafts = draftsIn(database, worktree)
  const files = withDraftedFiles(found, drafts.map(draft => draft.path)).map((file, index) => {
    const { diff, note } = diffs[index] ?? { diff: '', note: 'This file has no changes any more.' }
    const comments = drafts.filter(draft => draft.path === file.path).map(draft => ({ ...draft, isOutdated: isOutdated(draft, diff) }))
    return { ...file, diff, note, version: versionOf(diff, note), comments }
  })
  return { ...change, isChatOpen: chatFor(database, change, session) !== undefined, files }
}

const stage = async (database: Database, directory: string, worktree: string, path: unknown, version: unknown) => {
  changeOf(database, worktree)
  await withIndexCopy(directory, async copy => {
    const file = (await readFiles(run, worktree, copy)).find(candidate => candidate.path === path)
    const shown = await readDiff(run, worktree, copy, file, DIFF_LIMIT)
    if (!file || versionOf(shown.diff, shown.note) !== version) throw new Refusal(FILE_CHANGED, 409)
    await toggleStaged(run, worktree, file)
  })
}

const keepComment = (database: Database, worktree: string, body: JsonObject) => {
  changeOf(database, worktree)
  const { path, side, start, end, code, selected, text } = body
  const draft = { id: isText(body.id) && body.id ? body.id : crypto.randomUUID(), path, side, start, end, code, text, ...(selected ? { selected } : {}) } as Draft
  if (!hasPlace(draft)) throw new Refusal('A comment needs a file, lines and a text.', 400)
  saveDraft(database, worktree, draft)
}

const send = (database: Database, worktree: string, session: string) => {
  const change = changeOf(database, worktree)
  const chat = chatFor(database, change, session)
  if (!chat) throw new Refusal(CHAT_CLOSED, 409)
  queuePrompt(database, change, chat)
}

const openEditor = async (database: Database, worktree: string) => {
  const command = editorCommand(changeOf(database, worktree).worktree)
  if (!command || (await run(command)).exitCode !== 0) throw new Refusal('The editor could not be opened.', 500)
}

const readSettings = (path: string): { port: number; key: string } => {
  try {
    const { port, key } = JSON.parse(readFileSync(path, 'utf8')) as { port?: unknown; key?: unknown }
    if (Number.isInteger(port) && typeof key === 'string' && key.length >= 32) return { port: port as number, key }
  } catch {}
  return { port: 0, key: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex') }
}

export const startReviewWeb = (database: Database, directory: string) => {
  const settingsPath = join(directory, 'web.json')
  const { port: usualPort, key } = readSettings(settingsPath)

  const act = async (action: string, body: JsonObject): Promise<WebReview> => {
    const worktree = isText(body.worktree) ? body.worktree : ''
    const session = isText(body.session) ? body.session : ''
    if (action === 'comment') keepComment(database, worktree, body)
    else if (action === 'discard') dropDraft(database, worktree, String(body.id))
    else if (action === 'stage') await stage(database, directory, worktree, body.path, body.version)
    else if (action === 'send') send(database, worktree, session)
    else if (action === 'editor') await openEditor(database, worktree)
    else if (action !== 'review') throw new Refusal('not found', 404)
    return readReview(database, directory, worktree, session)
  }

  const answer = async (request: Request, port: number): Promise<Response> => {
    const { pathname } = new URL(request.url)
    if (request.headers.get('host') !== `${HOST}:${port}`) return new Response('not found', { status: 404 })
    const page = PAGE_FILES[pathname]
    if (page && request.method === 'GET') return new Response(Bun.file(join(PAGE, page.file)), { headers: { ...SAFE_HEADERS, 'content-type': page.type } })
    if (!pathname.startsWith('/api/') || request.method !== 'POST') return new Response('not found', { status: 404 })
    if (request.headers.get(KEY_HEADER) !== key) return Response.json({ error: 'Open the review again from forge.' }, { status: 403, headers: SAFE_HEADERS })
    try {
      const body: unknown = await request.json()
      return Response.json(await act(pathname.slice('/api/'.length), isObject(body) ? body : {}), { headers: SAFE_HEADERS })
    } catch (error) {
      return Response.json({ error: error instanceof Error ? error.message : String(error) }, { status: error instanceof Refusal ? error.status : 500, headers: SAFE_HEADERS })
    }
  }

  const listen = (port: number) => Bun.serve({ hostname: HOST, port, maxRequestBodySize: BODY_LIMIT, fetch: (request, server) => answer(request, server.port!) })
  const server = (() => { try { return listen(usualPort) } catch { return listen(0) } })()
  writeFileSync(settingsPath, JSON.stringify({ port: server.port, key }), { mode: 0o600 })
  chmodSync(settingsPath, 0o600)

  return {
    link: (worktree: string, session: string) => {
      changeOf(database, worktree)
      return { command: [...(OPENERS[process.platform] ?? ['xdg-open']), `http://${HOST}:${server.port}/#${new URLSearchParams({ worktree, session, key })}`] }
    },
    stop: () => server.stop(true),
  }
}
