import { millisecondsOf } from './chat'
import type { CoreEvent } from './core-event'
import { showsIn, type Told, toldOf } from './history'

export const announcementsOf = (events: CoreEvent[], since: number): Told[] =>
  events.filter(event => millisecondsOf(event.at) >= since && showsIn(event, 'toast')).map(toldOf)
