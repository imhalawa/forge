import type { Database } from 'bun:sqlite'
import { rmSync } from 'node:fs'
import { join } from 'node:path'

import type { Change, Draft, Registries, WebReview } from '../../types'
import { readAllDiffs, readDiff, readFiles, type RunGit, toggleStaged } from '../adapters/git/worktree-diff'
import { TOOL_PATH } from '../adapters/github/github'
import { isObject, isText, type JsonObject } from '../scripts/json'
import { approvalPrompt, changeAt, hasPlace, isOutdated, withDraftedFiles } from '../state/review'
import { editorCommand } from '../views/text'
import { Refusal } from './refusal'
import { chatFor, draftsIn, dropDraft, queuePrompt, queueText, releaseLostPrompts, saveDraft } from './review-drafts'

const DIFF_LIMIT = 400_000

export const FILE_CHANGED = 'This file changed since you looked. Read it again, then stage it.'
export const CHAT_CLOSED = 'The forge chat is closed. Open it, then send again. Your comments are kept.'
export const NOT_READY = 'This change is not waiting for your review now.'
export const COMMENTS_LEFT = 'Send or delete your comments first.'
export const CHANGED_SINCE = 'The change is not the one you looked at. Read it again, then approve it.'
export const NOTHING_TO_OPEN = 'There is no file to open a pull request with.'
export const NO_CHAT = 'The forge chat is closed. Open it, then approve again.'

const run: RunGit = async (argv, init) => {
  const child = Bun.spawn([...argv], { env: { ...process.env, PATH: `${TOOL_PATH}:${process.env.PATH ?? ''}`, ...init?.env }, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' })
  const [stdout, stderr] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
  return { exitCode: await child.exited, stdout, stderr }
}

const versionOf = (diff: string, note: string) => Bun.hash(`${note}\n${diff}`).toString(36)

export const changeOf = (database: Database, worktree: string): Change & { state: string } => {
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

const approve = async (database: Database, directory: string, worktree: string, body: JsonObject, session: string) => {
  const change = changeOf(database, worktree)
  if (change.state !== 'review') throw new Refusal(NOT_READY, 409)
  if (draftsIn(database, worktree).length > 0) throw new Refusal(COMMENTS_LEFT, 409)
  const chat = chatFor(database, change, session)
  if (!chat) throw new Refusal(NO_CHAT, 409)
  const { found, diffs } = await withIndexCopy(directory, async copy => {
    const found = await readFiles(run, worktree, copy)
    return { found, diffs: await readAllDiffs(run, worktree, copy, found, DIFF_LIMIT) }
  })
  const now = found.map((file, index) => `${file.path}\n${file.staged}\n${versionOf(diffs[index]!.diff, diffs[index]!.note)}`)
  const shown = (Array.isArray(body.files) ? body.files : []).map(file => (isObject(file) ? `${String(file.path)}\n${String(file.staged)}\n${String(file.version)}` : ''))
  if (now.toSorted().join('\n') !== shown.toSorted().join('\n')) throw new Refusal(CHANGED_SINCE, 409)
  const chosen = body.isEverything === true ? found : found.filter(file => file.staged !== 'none')
  if (chosen.length === 0) throw new Refusal(NOTHING_TO_OPEN, 409)
  if (body.isEverything === true) for (const file of found) if (file.staged !== 'all') await toggleStaged(run, worktree, file)
  queueText(database, chat, approvalPrompt(change, chosen.map(file => file.path)))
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

const openEditor = async (database: Database, worktree: string, editor: string) => {
  const command = editorCommand(changeOf(database, worktree).worktree, editor)
  if (!command || (await run(command)).exitCode !== 0) throw new Refusal('The editor could not be opened.', 500)
}

export const reviewActions = (database: Database, directory: string, editor: () => string) => {
  const actions: Record<string, (body: JsonObject, worktree: string, session: string) => unknown> = {
    review: () => undefined,
    comment: (body, worktree) => keepComment(database, worktree, body),
    discard: (body, worktree) => dropDraft(database, worktree, String(body.id)),
    stage: (body, worktree) => stage(database, directory, worktree, body.path, body.version),
    send: (_body, worktree, session) => send(database, worktree, session),
    approve: (body, worktree, session) => approve(database, directory, worktree, body, session),
    editor: (_body, worktree) => openEditor(database, worktree, editor()),
  }
  return {
    has: (action: string) => Object.hasOwn(actions, action),
    act: async (action: string, body: JsonObject): Promise<WebReview> => {
      const worktree = isText(body.worktree) ? body.worktree : ''
      const session = isText(body.session) ? body.session : ''
      await actions[action]!(body, worktree, session)
      return readReview(database, directory, worktree, session)
    },
  }
}
