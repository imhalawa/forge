import { REVIEW_QUERY } from '../domain/plugin-needs'
import type { Place, Route } from '../domain/place'
import type { Review } from '../domain/review'
import { type Link, type Session, sessionsFor } from '../domain/session'
import { addressesIn } from '../domain/work-item'
import { useAsked } from './use-asked'
import { useChat } from './use-chat'
import { useShared } from './use-kept'

type Known = { sessions: Session[]; everyone: Session[]; links: Link[] }

export const useChatChoice = (route: Route, place: Place, { sessions, everyone, links }: Known) => {
  const [picked, setPicked] = useShared<{ on?: string; address: string } | undefined>('picked', undefined)
  const { task, part } = place
  const isReviewing = place.current === 'review'
  const address = place.address ?? (isReviewing ? route.name : undefined)
  const isOnAddress = address !== undefined
  const sessionsOf = (addresses: string[]) => sessionsFor(sessions, links, addresses)
  const builders = isOnAddress ? sessionsOf([address]) : []
  const inScope = task ? sessionsOf(addressesIn(task)) : sessions.filter(session => !session.isGone)
  const ofTask = isOnAddress ? builders : inScope
  const scope = isOnAddress ? address : part?.id
  const ofPart = part ? sessionsOf(addressesIn(part)) : []
  const chosen = picked && picked.on === scope ? picked.address : undefined
  const reviewed = useAsked<Review>(isReviewing ? 'request' : undefined, { name: REVIEW_QUERY, address: route.name })
  const [told] = useShared<{ address: string; session: string } | undefined>('context:session', undefined)
  const toldSession = told && told.address === address ? told.session : reviewed.value?.session
  const attached = everyone.find(one => one.address === toldSession)
  const usual = isOnAddress ? attached ?? builders[0] : ofPart[0] ?? ofTask[0]
  const session = everyone.find(({ address }) => address === chosen) ?? usual
  const isListed = ofTask.some(({ address }) => address === session?.address)
  const choices = session && !isListed ? [session, ...ofTask] : ofTask
  const chat = useChat(session?.address, session?.isSubAgent)
  const pick = (address: string, on = scope) => setPicked({ on, address })
  return { session, choices, ofTask, chat, pick }
}
