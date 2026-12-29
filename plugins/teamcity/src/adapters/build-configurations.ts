import { Problem } from '@imhalawa/forge-sdk'

import type { PipelineEntry } from '../domain/pipeline'
import type { States } from '../settings'
import { type Connection, get } from './teamcity-rest'

type BuildType = {
  'id': string
  'name': string
  'type'?: string
  'snapshot-dependencies'?: { 'snapshot-dependency'?: { 'source-buildType'?: { id?: string } }[] }
}

type Configurations = {
  ids: Record<string, string>
  kinds: Record<string, string>
}

const KEPT_MILLISECONDS = 6 * 3_600_000
const FIELDS = 'buildType(id,name,type,snapshot-dependencies(snapshot-dependency(source-buildType(id))))'

const kept = new Map<string, { at: number; value: BuildType[] }>()

const stepsOf = (types: BuildType[]): Record<string, string> => {
  const ids = new Set(types.map(type => type.id))
  const sourcesOf = (type: BuildType): string[] => {
    const dependencies = type['snapshot-dependencies']?.['snapshot-dependency'] ?? []
    const sources = dependencies.flatMap(dependency => dependency['source-buildType']?.id ?? [])
    return sources.filter(id => ids.has(id))
  }
  const needs = new Map(types.map(type => [type.id, sourcesOf(type)]))

  const chained = new Set([...needs].flatMap(([id, sources]) => (sources.length ? [id, ...sources] : [])))
  const shown = chained.size ? types.filter(type => chained.has(type.id)) : types

  const depth = (id: string, seen: Set<string> = new Set()): number => {
    if (seen.has(id)) return 0
    const below = (needs.get(id) ?? []).map(source => depth(source, new Set([...seen, id])))
    return Math.max(-1, ...below) + 1
  }
  const ranked = shown.map((type, index) => ({ type, index, depth: depth(type.id) }))
  const ordered = ranked.sort((first, second) => first.depth - second.depth || first.index - second.index)
  return Object.fromEntries(ordered.map(({ type }) => [type.name, type.id]))
}

const kindsOf = (types: BuildType[], states: States): Record<string, string> =>
  Object.fromEntries(
    types.flatMap(type => {
      const kind = states.type?.[type.type ?? '']
      return kind ? [[type.name, kind]] : []
    }),
  )

const typesOf = async (connection: Connection, project: string, now: number): Promise<BuildType[]> => {
  const key = `${connection.url}/${project}`
  const known = kept.get(key)
  if (known && now - known.at < KEPT_MILLISECONDS) return known.value

  const path = `projects/id:${project}/buildTypes?fields=${FIELDS}`
  const found = await get<{ buildType?: BuildType[] }>(connection, path)
  const value = found.buildType ?? []
  kept.set(key, { at: now, value })
  return value
}

export const configurationsOf = async (
  connection: Connection,
  entry: PipelineEntry,
  states: States,
  now: number,
): Promise<Configurations> => {
  const types = await typesOf(connection, entry.project, now)
  const ids = stepsOf(types)
  if (Object.keys(ids).length > 0) return { ids, kinds: kindsOf(types, states) }
  if (entry.environments) return { ids: entry.environments, kinds: {} }

  const message = `TeamCity has no build configuration in project ${entry.project}. Correct it in the TeamCity `
    + '"Pipelines" setting.'
  throw new Problem('unmapped', message)
}
