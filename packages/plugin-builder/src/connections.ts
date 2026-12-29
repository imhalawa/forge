import type { Definition } from '@imhalawa/forge-sdk/definition'
import { FORGE_EVENTS } from '@imhalawa/forge-sdk/version'
import { definitionOf, heardEvents } from './file-rules'
import { askedIn, sentIn } from './names-in-code'
import { type PluginFile, readAllCode } from './plugin-files'
import type { FullManifest, WrittenManifest } from './plugin-manifest'

type Connections = Pick<
  FullManifest,
  'offers' | 'asks' | 'sends' | 'listensTo' | 'agentTools' | 'answersForOthers'
>

const sorted = (names: string[]): string[] => [...new Set(names)].sort()

const listOrNothing = (names: string[]): string[] | undefined => (names.length > 0 ? sorted(names) : undefined)

const answersForOthers = (files: PluginFile[]): Record<string, string[]> | undefined => {
  const wider = files.filter(file => Array.isArray(file.exported.answersFor))
  if (wider.length === 0) return undefined
  return Object.fromEntries(wider.map(({ name, exported }) => [name, exported.answersFor as string[]]))
}

export const definitionsOf = (files: PluginFile[]): Definition[] =>
  files.map(definitionOf).filter(definition => definition !== undefined)

export const undescribedEvents = (source: string, definitions: Definition[]): string[] => {
  const events = new Set(definitions.filter(({ kind }) => kind === 'event').map(({ name }) => name))
  const sent = sentIn(readAllCode(source).join('\n'))
  const undescribed = sorted(sent).filter(name => !events.has(name))
  return undescribed.map(name => `publishes ${name} but does not declare it. Add src/events/${name}.ts`)
}

export const connectionsOf = (
  source: string,
  written: WrittenManifest,
  files: PluginFile[],
  definitions: Definition[],
): Connections => {
  const offers = definitions.filter(({ kind }) => kind !== 'event').map(({ name }) => name)
  const sends = definitions.filter(({ kind }) => kind === 'event').map(({ name }) => name)
  const asked = askedIn(readAllCode(source).join('\n')).filter(name => !offers.includes(name))
  const heard = files.filter(({ folder }) => folder === 'listeners').flatMap(heardEvents)
  const heardFromPlugins = heard.filter(name => !FORGE_EVENTS.includes(name))

  return {
    offers: sorted(offers),
    asks: listOrNothing([...asked, ...(written.asks ?? [])]),
    sends: listOrNothing(sends),
    listensTo: listOrNothing([...heardFromPlugins, ...(written.listensTo ?? [])]),
    agentTools: listOrNothing(files.filter(file => file.exported.forAgents === true).map(({ name }) => name)),
    answersForOthers: answersForOthers(files),
  }
}
