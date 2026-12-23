import type { AppOverview } from '../../../types'
import { nameOf } from './chats'

export type News = { id: string; at: number; title: string; text: string; href: string; kind: 'done' | 'waiting' | 'run'; topic: string; chat?: string }

const READ = 'forge-read'
const CLEARED = 'forge-cleared'

export const newsOf = ({ events, sessions }: AppOverview): News[] => [
  ...events.map(({ id, run, ts, kind, text }): News => ({ id: `run:${id}`, at: ts, title: run, text, href: `#/runs/${encodeURIComponent(run)}`, kind: 'run', topic: kind })),
  ...sessions.flatMap((session): News[] => {
    const { chat } = session
    const about = { chat: session.id, title: nameOf(session), href: `#/chats/${encodeURIComponent(session.id)}` }
    if (chat?.state === 'waiting') return [{ ...about, id: `waiting:${session.id}:${chat.since}`, at: chat.since, text: chat.note || 'Claude waits on you.', kind: 'waiting', topic: 'waiting' }]
    if (chat?.state === 'idle' && chat.done) return [{ ...about, id: `done:${session.id}:${chat.done}`, at: chat.done, text: chat.note || chat.last || 'Claude is done.', kind: 'done', topic: 'done' }]
    return []
  }),
].sort((one, other) => other.at - one.at)

export const isOnScreen = ({ chat, href }: News): boolean => (chat ? document.querySelector(`[data-chat='${CSS.escape(chat)}']`) !== null : href === location.hash)

export const readUntil = (): number => {
  const kept = Number(localStorage.getItem(READ))
  if (kept) return kept
  const now = Date.now() / 1000
  localStorage.setItem(READ, String(now))
  return now
}

export const markRead = (at: number): void => localStorage.setItem(READ, String(at))

export const clearedUntil = (): number => Number(localStorage.getItem(CLEARED))

export const markCleared = (at: number): void => localStorage.setItem(CLEARED, String(at))
