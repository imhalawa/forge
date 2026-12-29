import type { LoadedPlugin } from './plugin-overview'

export const ANY_OWNER = 'all'

type Loaded = ReadonlyMap<string, LoadedPlugin>

export const offeringIn = (loaded: Loaded, name: string): string[] =>
  [...loaded].filter(([, { plugin }]) => plugin.manifest.offers.includes(name)).map(([id]) => id)

export const answersIn = (loaded: Loaded, id: string, name: string, owner: string): boolean =>
  loaded.get(id)?.plugin.manifest.answersForOthers?.[name]?.includes(owner) ?? false

export const answeringIn = (loaded: Loaded, name: string, owner: string): string | undefined => {
  const answering = (wanted: string) => [...loaded.keys()].find(id => answersIn(loaded, id, name, wanted))
  return answering(owner) ?? answering(ANY_OWNER)
}
