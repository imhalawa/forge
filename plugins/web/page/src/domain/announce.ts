import type { CoreEvent } from './core-event'
import { type Told, toldOf } from './history'

const ALWAYS = ['question-asked', 'notice-raised', 'deploy-updated']
const SESSION_STATES = ['waiting', 'idle']
const SECONDS_LIMIT = 100_000_000_000

const millisecondsOf = (at: number): number => at < SECONDS_LIMIT ? at * 1000 : at

const stateOf = ({ data }: CoreEvent): string => (data as { state?: string }).state ?? ''

const isAnnounced = (event: CoreEvent): boolean =>
  event.name === 'session-updated' ? SESSION_STATES.includes(stateOf(event)) : ALWAYS.includes(event.name)

export const announcementsOf = (events: CoreEvent[], since: number, labels: Map<string, string>): Told[] =>
  events
    .filter(event => millisecondsOf(event.at) >= since && isAnnounced(event))
    .map(event => {
      const told = toldOf(event, labels)
      const isDone = event.name === 'session-updated' && stateOf(event) === 'idle'
      return isDone ? { ...told, text: `${labels.get(event.address ?? '') ?? told.from} is done` } : told
    })
