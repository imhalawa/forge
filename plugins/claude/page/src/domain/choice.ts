import { type Link, type Session, sessionsFor } from '@imhalawa/forge-sdk/work/session'

export type Work = { address: string; scope: string; all: string[]; part: string[] }
export type Opened = { address: string; on?: string; focus?: number }
export type ToldSession = { address: string; session?: string }

type Given = {
  sessions: Session[]
  everyone: Session[]
  links: Link[]
  here?: string
  work?: Work
  opened?: Opened
  told?: ToldSession
}

export const choiceOf = ({ sessions, everyone, links, here, work, opened, told }: Given) => {
  const sessionsOf = (addresses: string[]) => sessionsFor(sessions, links, addresses)
  const builders = here ? sessionsOf([here]) : []
  const inScope = work ? sessionsOf(work.all) : sessions.filter(session => !session.isGone)
  const ofTask = here ? builders : inScope
  const scope = here ?? work?.scope
  const ofPart = work ? sessionsOf(work.part) : []
  const picked = opened && opened.on === scope ? opened.address : undefined
  const toldHere = here && told?.address === here ? told.session : undefined
  const usual = here ? everyone.find(one => one.address === toldHere) ?? builders[0] : ofPart[0] ?? ofTask[0]
  const session = everyone.find(one => one.address === picked) ?? usual
  const isListed = ofTask.some(one => one.address === session?.address)
  const choices = session && !isListed ? [session, ...ofTask] : ofTask
  return { session, choices, ofTask, scope }
}
