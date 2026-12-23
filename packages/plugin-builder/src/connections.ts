import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { catalog } from '@imhalawa/forge-catalog'
import type { Definition } from '@imhalawa/forge-sdk/definition'
import { FORGE_EVENTS } from '@imhalawa/forge-sdk/version'
import { heardEvents, isDefined, ownDefinition } from './file-rules'
import { namesIn } from './names-in-code'
import { type PluginFile, readAllCode } from './plugin-files'
import type { FullManifest, WrittenManifest } from './plugin-manifest'

type Connections = Pick<
  FullManifest,
  'offers' | 'asks' | 'sends' | 'listensTo' | 'agentTools' | 'answersForOthers' | 'skills'
>

const sorted = (names: string[]): string[] => [...new Set(names)].sort()

const listOrNothing = (names: string[]): string[] | undefined => (names.length > 0 ? sorted(names) : undefined)

const namesOf = (definitions: Definition[], isWanted: (kind: string) => boolean): Set<string> =>
  new Set(definitions.filter(({ kind }) => isWanted(kind)).map(({ name }) => name))

const answersForOthers = (files: PluginFile[]): Record<string, string[]> | undefined => {
  const wider = files.filter(file => Array.isArray(file.exported.answersFor))
  if (wider.length === 0) return undefined
  return Object.fromEntries(wider.map(({ name, exported }) => [name, exported.answersFor as string[]]))
}

export class PluginConnections {
  private readonly own: Definition[]
  private readonly known: Definition[]
  private readonly heard: string[]
  private readonly code: ReturnType<typeof namesIn>

  constructor(
    private readonly source: string,
    private readonly written: WrittenManifest,
    private readonly files: PluginFile[],
  ) {
    this.own = files.map(ownDefinition).filter(definition => definition !== undefined)
    this.known = [...catalog, ...this.own]
    this.heard = files.filter(({ folder }) => folder === 'listeners').flatMap(heardEvents)
    this.code = namesIn(readAllCode(source).join('\n'))
  }

  problems(): string[] {
    const { asks = [], listensTo = [] } = this.written
    const names = new Set([...namesOf(this.known, () => true), ...FORGE_EVENTS, ...asks, ...listensTo])
    const strangers = [...this.code.used, ...this.heard].filter(name => !names.has(name))
    return sorted(strangers).map(name =>
      `nobody defines ${name}. Correct it, or name it in "asks" or "listensTo" when it is of another plugin`,
    )
  }

  all(): Connections {
    const { quoted, sent } = this.code
    const events = namesOf(this.known, kind => kind === 'event')
    const questions = namesOf(this.known, kind => kind !== 'event')
    const ownEvents = [...namesOf(this.own, kind => kind === 'event')]
    const offers = this.files.filter(file => isDefined(file) && file.folder !== 'events').map(({ name }) => name)

    const asked = [...quoted, ...sent].filter(name => questions.has(name) && !offers.includes(name))
    const watched = [...quoted].filter(name => events.has(name) && !ownEvents.includes(name))
    const heard = this.heard.filter(name => events.has(name))

    return {
      offers: sorted(offers),
      asks: listOrNothing([...asked, ...(this.written.asks ?? [])]),
      sends: listOrNothing([...ownEvents, ...[...sent].filter(name => events.has(name))]),
      listensTo: listOrNothing([...watched, ...heard, ...(this.written.listensTo ?? [])]),
      agentTools: listOrNothing(this.files.filter(file => file.exported.forAgents === true).map(({ name }) => name)),
      answersForOthers: answersForOthers(this.files),
      skills: existsSync(join(this.source, 'skills')) ? 'skills' : undefined,
    }
  }

  definitions({ offers, asks = [], sends = [], listensTo = [] }: Connections): Definition[] {
    const named = new Set([...offers, ...asks, ...sends, ...listensTo])
    return this.known.filter(({ name }) => named.has(name))
  }
}
