import type { Contributes } from '@imhalawa/forge-sdk/contributes'
import type { Manifest, PluginOverview, SettingSchema } from './plugin'

export type ViewTab = { address: string; title: string; icon: string }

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
  const { status = [], newWork = [], needsYou, search, announce } = contributes
  const actions = [
    ...views.flatMap(view => [...(view.actions ?? []), ...(view.menu ?? [])]),
    ...empty.flatMap(entry => entry.actions ?? []),
    ...quickActions,
    ...topActions,
  ]
  const titles = (list: { title: string }[]) => list.map(({ title }) => title)
  const also = [needsYou && 'Needs you', search && 'Search', announce?.length && 'Announcements']
  const groups = [
    { label: 'Ribbon', names: titles(ribbon) },
    { label: 'Panes', names: titles(containers) },
    { label: 'Sections and pages', names: titles(views) },
    { label: 'Actions', names: [...new Set(titles(actions))] },
    { label: 'Status bar', names: status.map(({ id }) => id) },
    { label: 'New work', names: titles(newWork) },
    { label: 'Also', names: also.filter(name => typeof name === 'string') },
  ]
  return groups.filter(({ names }) => names.length > 0)
}

export const viewTabs = (plugins: PluginOverview[]): ViewTab[] => {
  const running = plugins.filter(plugin => plugin.state === 'running')
  return running.flatMap(({ id, manifest }) => {
    const views = manifest?.views ?? []
    return views.map(view => ({ address: `${id}:${view.id}`, title: view.title, icon: view.icon }))
  })
}

export const HOME_VIEW = 'tree:work'

export const homeFirst = (tabs: ViewTab[]): ViewTab[] => {
  const isHome = ({ address }: ViewTab) => address === HOME_VIEW
  return [...tabs.filter(isHome), ...tabs.filter(tab => !isHome(tab))]
}
