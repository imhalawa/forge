import type { Answered, Session } from '@imhalawa/forge-sdk/work/session'

export type SubAgentFacts = {
  address: string
  title: string
  partOf: string
  state: 'working' | 'finished' | 'stopped'
  since: number
  kind?: string
  note?: string
}

export type Nested = { session: Session; level: number }

const LOOKS = {
  working: { word: 'Working', standing: 'working', tone: 'active' },
  finished: { word: 'Finished', standing: 'finished', tone: 'good' },
  stopped: { word: 'Stopped', standing: 'waiting', tone: 'neutral' },
} as const

export const subAgentsFrom = (answers: Answered<{ agents: SubAgentFacts[] }>[]): Session[] =>
  answers.flatMap(({ value }) => value?.agents ?? []).map(({ address, title, partOf, state, since, kind, note }) => {
    const { word, standing, tone } = LOOKS[state]
    return {
      address,
      node: { label: title, state: word, tone, note: note ?? kind },
      standing,
      isGone: state !== 'working',
      isSubAgent: true,
      since,
      partOf,
    }
  })

export const nestedUnder = (roots: Session[], everyone: Session[]): Nested[] => {
  const seen = new Set<string>()
  const withInside = (session: Session, level: number): Nested[] => {
    if (seen.has(session.address)) return []
    seen.add(session.address)
    const inside = everyone
      .filter(({ partOf }) => partOf === session.address)
      .toSorted((one, two) => Number(one.isGone) - Number(two.isGone))
    return [{ session, level }, ...inside.flatMap(one => withInside(one, level + 1))]
  }

  const isTop = (session: Session) => !roots.some(({ address }) => isInside(session, address, everyone))
  return roots.filter(isTop).flatMap(root => withInside(root, 0))
}

export const isInside = (session: Session, address: string, everyone: Session[]): boolean => {
  const seen = new Set([session.address])
  let above = session.partOf
  while (above && !seen.has(above)) {
    if (above === address) return true
    seen.add(above)
    above = everyone.find(one => one.address === above)?.partOf
  }
  return false
}

export const isOver = ({ session, level }: Nested): boolean => level > 0 && session.isGone

export const hostsFor = (session: Session, everyone: Session[]): Session[] =>
  everyone.filter(one => {
    const isCandidate = !one.isSubAgent && !one.isGone && one.address !== session.address
    return isCandidate && !isInside(one, session.address, everyone)
  })
