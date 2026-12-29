import { type Link, type Session, sessionsFor } from '@imhalawa/forge-sdk/work/session'

import type { ActiveWork } from '../domain/active'
import { isOnAddress, type Place } from '../domain/place'
import { useChat } from './use-chat'
import { useShared } from './use-kept'

type Known = { sessions: Session[]; everyone: Session[]; links: Link[] }

export const useChatChoice = (place: Place, active: ActiveWork | undefined, { sessions, everyone, links }: Known) => {
  const [picked, setPicked] = useShared<{ on?: string; address: string } | undefined>('picked', undefined)
  const { address } = place
  const isOwn = isOnAddress(place)
  const sessionsOf = (addresses: string[]) => sessionsFor(sessions, links, addresses)
  const builders = isOwn ? sessionsOf([address!]) : []
  const inScope = active ? sessionsOf(active.all) : sessions.filter(session => !session.isGone)
  const ofTask = isOwn ? builders : inScope
  const scope = isOwn ? address : active?.scope
  const ofPart = active ? sessionsOf(active.part) : []
  const chosen = picked && picked.on === scope ? picked.address : undefined
  const [told] = useShared<{ address: string; session: string } | undefined>('context:session', undefined)
  const toldSession = told && told.address === address ? told.session : undefined
  const attached = everyone.find(one => one.address === toldSession)
  const usual = isOwn ? attached ?? builders[0] : ofPart[0] ?? ofTask[0]
  const session = everyone.find(({ address }) => address === chosen) ?? usual
  const isListed = ofTask.some(({ address }) => address === session?.address)
  const choices = session && !isListed ? [session, ...ofTask] : ofTask
  const chat = useChat(session?.address, session?.isSubAgent)
  const pick = (address: string, on = scope) => setPicked({ on, address })
  return { session, choices, ofTask, chat, pick }
}
