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
