import type { Database } from 'bun:sqlite'

import type { Change, Draft } from '../../types'
import { draftsOf, reviewPrompt } from '../state/review'
import { addMessage } from './chats'
import { inTransaction, liveSessions } from './store'

export type KeptDraft = Draft & { isSending: boolean }
export type ReviewPrompt = { id: string; text: string }

export const NOT_FREE = 'This comment is on its way to the chat.'
export const NO_COMMENTS = 'There are no comments to send.'

const now = () => Date.now() / 1000

export const draftsIn = (database: Database, worktree: string): KeptDraft[] =>
  database.query<{ draft: string; prompt: string | null }, [string]>('select draft, prompt from review_drafts where worktree=? order by at, rowid').all(worktree)
    .flatMap(({ draft, prompt }) => draftsOf([JSON.parse(draft)]).map(kept => ({ ...kept, isSending: prompt !== null })))

export const saveDraft = (database: Database, worktree: string, draft: Draft): void => {
  const { changes } = database.run(
    'insert into review_drafts values(?,?,?,null,?) on conflict(id) do update set draft=excluded.draft where prompt is null and worktree=excluded.worktree',
    [draft.id, worktree, JSON.stringify(draft), now()],
  )
  if (changes === 0) throw new Error(NOT_FREE)
}

export const dropDraft = (database: Database, worktree: string, id: string): void => {
  database.run('delete from review_drafts where id=? and worktree=? and prompt is null', [id, worktree])
}

export const queueText = (database: Database, session: string, text: string): string => {
  const id = crypto.randomUUID()
  database.run('insert into review_prompts values(?,?,?,?)', [id, session, text, now()])
  return id
}

export const queuePrompt = (database: Database, change: Change, session: string): void => inTransaction(database, () => {
  const drafts = draftsIn(database, change.worktree).filter(draft => !draft.isSending)
  if (drafts.length === 0) throw new Error(NO_COMMENTS)
  const id = queueText(database, session, reviewPrompt({ ...change, drafts }))
  database.run('update review_drafts set prompt=? where worktree=? and prompt is null', [id, change.worktree])
})

export const promptsFor = (database: Database, session: string): ReviewPrompt[] =>
  database.query<ReviewPrompt, [string]>('select id, text from review_prompts where session=? order by at').all(session)

export const settlePrompt = (database: Database, id: string, isAccepted: boolean): void => inTransaction(database, () => {
  const prompt = database.query<{ session: string; text: string }, [string]>('select session, text from review_prompts where id=?').get(id)
  if (prompt) addMessage(database, prompt.session, { role: 'you', text: prompt.text, ...(isAccepted ? {} : { isRefused: true }) })
  database.run(isAccepted ? 'delete from review_drafts where prompt=?' : 'update review_drafts set prompt=null where prompt=?', [id])
  database.run('delete from review_prompts where id=?', [id])
})

export const releaseLostPrompts = (database: Database): void => {
  const live = new Set(liveSessions(database).map(session => session.id))
  const waiting = database.query<{ id: string; session: string }, []>('select id, session from review_prompts').all()
  for (const { id, session } of waiting) if (!live.has(session)) settlePrompt(database, id, false)
}

export const chatFor = (database: Database, change: Change, session: string): string | undefined => {
  const chats = liveSessions(database)
  const isInWorktree = (cwd: string) => cwd === change.worktree || cwd.startsWith(`${change.worktree}/`)
  return (chats.find(({ id }) => id === session) ?? chats.find(({ ticket, cwd }) => ticket === change.ticket && !isInWorktree(cwd)))?.id
}
