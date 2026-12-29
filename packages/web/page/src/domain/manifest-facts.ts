import type { Contributes } from '@imhalawa/forge-sdk/contributes'
import type { Manifest, SettingSchema } from './plugin'

const secretsIn = (name: string, schema: SettingSchema): string[] => {
  const { title = name, secret, properties = {}, additionalProperties } = schema
  const variable = (schema.default as { env?: string } | undefined)?.env
  if (secret) return [variable ?? title]

  const inside = Object.entries(properties).flatMap(([child, field]) => secretsIn(child, field))
  const others = typeof additionalProperties === 'object' ? secretsIn(name, additionalProperties) : []
  return [...inside, ...others]
}

type Use = { label: string; names: string[] }

export const usesOf = ({ uses }: Manifest, settings: SettingSchema = {}): Use[] => {
  const groups = [
    { label: 'Programs', names: uses.programs },
    { label: 'Websites', names: uses.websites },
    { label: 'Secrets', names: secretsIn('settings', settings) },
  ]
  return groups.filter(({ names }) => names.length > 0)
}

export const addsOf = (contributes: Contributes = {}): Use[] => {
  const { ribbon = [], containers = [], views = [], empty = [], quickActions = [], topActions = [] } = contributes
  const { widgets = [], status = [], newWork = [], needsYou, search, sessions, announce } = contributes
  const actions = [
    ...views.flatMap(view => [...(view.actions ?? []), ...(view.menu ?? [])]),
    ...empty.flatMap(entry => entry.actions ?? []),
    ...quickActions,
    ...topActions,
  ]
  const titles = (list: { title: string }[]) => list.map(({ title }) => title)
  const runs = [...views, ...widgets].some(one => one.module) && 'Runs code in this page'
  const listens = announce?.length && 'Announcements'
  const also = [needsYou && 'Needs your action', search && 'Search', sessions && 'Agent sessions', listens, runs]
  const groups = [
    { label: 'Sidebar icons', names: titles(ribbon) },
    { label: 'Side panels', names: titles(containers) },
    { label: 'Sections and pages', names: titles(views) },
    { label: 'Widgets', names: titles(widgets) },
    { label: 'Actions', names: [...new Set(titles(actions))] },
    { label: 'Status bar', names: status.map(({ id }) => id) },
    { label: 'New items', names: titles(newWork) },
    { label: 'Other', names: also.filter(name => typeof name === 'string') },
  ]
  return groups.filter(({ names }) => names.length > 0)
}
