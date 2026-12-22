import type { ChatSummary, LiveSession } from '../../../types'

const ORDER: Record<ChatSummary['state'], number> = { waiting: 0, idle: 1, working: 2 }
const OLDER = 3

export const nameOf = ({ ticket, cwd, branch }: Pick<LiveSession, 'ticket' | 'cwd' | 'branch'>): string => {
  const folder = cwd.split('/').findLast(Boolean) ?? cwd
  return ticket ? `${ticket} ${folder.startsWith(ticket) ? folder.slice(ticket.length + 1) : folder}`.trim() : branch ? `${folder} ${branch}` : folder
}

export const inOrder = (sessions: LiveSession[]): LiveSession[] => sessions.toSorted((one, other) =>
  (one.chat ? ORDER[one.chat.state] : OLDER) - (other.chat ? ORDER[other.chat.state] : OLDER)
  || (other.chat?.since ?? 0) - (one.chat?.since ?? 0) || one.id.localeCompare(other.id))
