import type { Database } from 'bun:sqlite'

import type { ChatMessage, ChatReport, ChatSummary } from '../../types'
import { isObject, isText, type JsonObject } from '../scripts/json'
import { inTransaction, liveSessions } from './store'

const MOST_MESSAGES = 40
const MOST_CHARACTERS = 20_000
const PREVIEW_CHARACTERS = 160
const KEPT_SECONDS = 86_400

type ChatRow = { state: ChatSummary['state']; note: string; since: number; done: number | null; messages: string }

const STATES: readonly string[] = ['working', 'waiting', 'idle'] satisfies ChatSummary['state'][]

export const chatReportOf = ({ session, state, note, isDone, message }: JsonObject): ChatReport => {
  if (!isText(session) || !isText(state) || !STATES.includes(state)) throw new Error('a chat report needs its session and a known state')
  return {
    session, state: state as ChatSummary['state'], ...(isText(note) ? { note } : {}), isDone: isDone === true,
    ...(isObject(message) && isText(message.text) ? { message: { role: message.role === 'you' ? 'you' : 'claude', text: message.text } } : {}),
  }
}

const now = () => Date.now() / 1000

const rowOf = (database: Database, session: string): ChatRow | null =>
  database.query<ChatRow, [string]>('select state, note, since, done, messages from chats where session=?').get(session)

const withMessage = (messages: string, message: Omit<ChatMessage, 'at'> | undefined, at: number): string => {
  if (!message?.text.trim()) return messages
  const text = message.text.length > MOST_CHARACTERS ? `${message.text.slice(0, MOST_CHARACTERS)}…` : message.text
  return JSON.stringify([...JSON.parse(messages) as ChatMessage[], { ...message, text, at }].slice(-MOST_MESSAGES))
}

export const putChat = (database: Database, { session, state, note = '', isDone, message }: ChatReport): void => inTransaction(database, () => {
  const before = rowOf(database, session)
  const at = now()
  const isSame = before?.state === state && !isDone
  database.run(
    'insert into chats values(?,?,?,?,?,?,?) on conflict(session) do update set state=excluded.state, note=excluded.note, since=excluded.since, done=excluded.done, messages=excluded.messages, at=excluded.at',
    [session, state, isSame && !note ? before.note : note, isSame ? before.since : at, isDone ? at : before?.done ?? null, withMessage(before?.messages ?? '[]', message, at), at],
  )
  database.run('delete from chats where at < ? and session not in (select id from sessions)', [at - KEPT_SECONDS])
})

export const addMessage = (database: Database, session: string, message: Omit<ChatMessage, 'at'>): void => {
  const before = rowOf(database, session)
  if (before) database.run('update chats set messages=? where session=?', [withMessage(before.messages, message, now()), session])
}

export const messagesOf = (database: Database, session: string): ChatMessage[] => JSON.parse(rowOf(database, session)?.messages ?? '[]') as ChatMessage[]

export const sessionsWithChats = (database: Database) => liveSessions(database).map(session => {
  const row = rowOf(database, session.id)
  if (!row) return session
  const { state, note, since, done, messages } = row
  const last = (JSON.parse(messages) as ChatMessage[]).at(-1)?.text.trim().slice(0, PREVIEW_CHARACTERS) ?? ''
  return { ...session, chat: { state, note, since, done, last } satisfies ChatSummary }
})
