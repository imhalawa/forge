import type { AppOverview } from '../../../types'
import { access } from './api'

export type RunSummary = AppOverview['runs'][number]
export type RunStatus = { text: string; tone: 'you' | 'bad' | 'now' | '' }

const ASKS = [{ state: 'review', words: 'to review' }, { state: 'call', words: 'to merge' }, { state: 'stopped', words: 'stopped' }] as const

const chatsOf = (run: string, overview: AppOverview) => overview.sessions.filter(session => session.ticket === run)

export const isWaiting = (run: RunSummary, overview: AppOverview): boolean => (run.needsYou > 0 && !run.isDone) || chatsOf(run.key, overview).some(({ chat }) => chat?.state === 'waiting')

export const canAsk = (run: string, overview: AppOverview): boolean => overview.sessions.some(session => session.ticket === run || session.id === access?.session)

export const statusOf = (run: RunSummary, overview: AppOverview): RunStatus | undefined => {
  const amount = (state: string) => run.states.filter(candidate => candidate === state).length
  const chats = chatsOf(run.key, overview)
  const asks = ASKS.filter(({ state }) => amount(state) > 0).map(({ state, words }) => `${amount(state)} ${words}`)
  if (asks.length > 0) return { text: asks.join(', '), tone: 'you' }
  if (chats.some(({ chat }) => chat?.state === 'waiting')) return { text: 'Claude asks', tone: 'you' }
  if (run.isDone) return undefined
  if (run.failed > 0) return { text: `${run.failed} failed`, tone: 'bad' }
  if (amount('building') > 0) return { text: `${amount('building')} building`, tone: 'now' }
  if (chats.some(({ chat }) => chat?.state === 'working')) return { text: 'Claude works', tone: 'now' }
  return { text: chats.length > 0 ? 'Chat open' : 'No chat open', tone: '' }
}
