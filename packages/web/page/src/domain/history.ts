import type { CoreEvent } from './core-event'

export type Told = { id: number; at: number; address?: string; from: string; text: string }

export type Week = { label: string; amount: number }

export const TOLD_EVENTS = [
  'change-updated', 'deploy-updated', 'ticket-updated', 'question-asked', 'review-sent', 'review-approved',
  'tests-finished', 'session-updated', 'notice-raised',
]

const DAY = 24 * 60 * 60 * 1000
const WEEK = 7 * DAY
const WEEKS_SHOWN = 4

type Facts = { state?: string; environment?: string; text?: string; title?: string; passed?: number; failed?: number }

const sayings: Record<string, (label: string, facts: Facts) => string> = {
  'change-updated': (label, { state }) => `${label} is ${state ?? 'different'}`,
  'deploy-updated': (label, { environment, state }) => `${label}, ${environment}: ${state}`,
  'ticket-updated': label => `${label} changed`,
  'question-asked': (_label, { text }) => text ?? 'A question for you',
  'review-sent': label => `Your comments on ${label} were sent`,
  'review-approved': label => `You approved ${label}`,
  'tests-finished': (label, { passed = 0, failed = 0 }) =>
    `Tests ${failed > 0 ? 'failed' : 'passed'} in ${label}: ${passed} passed, ${failed} failed`,
  'session-updated': label => `${label} waits for you`,
  'notice-raised': (_label, { text }) => text ?? 'A notice',
}

export const worthTelling = ({ name, data }: CoreEvent): boolean =>
  name !== 'session-updated' || (data as Facts).state === 'waiting'

const shortName = (address = ''): string => address.slice(address.indexOf(':') + 1).split('/').slice(-2).join('/')

export const toldOf = (event: CoreEvent, labels: Map<string, string>): Told => {
  const { id, at, address, name } = event
  const facts = event.data as Facts
  const label = labels.get(address ?? '') ?? facts.title ?? shortName(address)
  const say = sayings[name]
  const text = say ? say(label, facts) : `${name} ${label}`
  return { id, at, address, from: address?.split(':')[0] ?? '', text }
}

export const mergedEachWeek = (events: CoreEvent[], now = Date.now()): Week[] => {
  const firstMerge = new Map<string, number>()
  for (const { name, address = '', data, at } of events) {
    const isMerge = name === 'change-updated' && (data as Facts).state === 'merged'
    if (isMerge && !firstMerge.has(address)) firstMerge.set(address, at)
  }

  const moments = [...firstMerge.values()]
  return Array.from({ length: WEEKS_SHOWN }, (_, index) => {
    const end = now - (WEEKS_SHOWN - 1 - index) * WEEK
    const amount = moments.filter(at => at > end - WEEK && at <= end).length
    const day = new Date(end - WEEK + DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    return { label: index === WEEKS_SHOWN - 1 ? 'Last 7 days' : day, amount }
  })
}
