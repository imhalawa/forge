import type { Contributes, Run, View } from '@imhalawa/forge-sdk/contributes'
import type { Definition } from '@imhalawa/forge-sdk/definition'
import { themeProblems } from '@imhalawa/forge-sdk/theme-checks'
import type { PluginPackage } from './manifest'

type Check = (contributes: Contributes, plugin: PluginPackage) => (string | undefined)[]

const PAGES = ['plugins', 'notices', 'open']

const isForeign = (reference: string): boolean => reference.includes(':')

const namesNo = (kind: string, reference: string | undefined, own: { id: string }[]): string | undefined => {
  if (!reference || isForeign(reference) || own.some(({ id }) => id === reference)) return undefined
  return `refers to a ${kind} that does not exist: ${reference}`
}

const checkViewPlace: Check = ({ views = [] }) =>
  views.map(view => (!view.in === !view.where ? `view ${view.id} needs exactly one of "in" or "where"` : undefined))

const PAGE_ONLY = ['route', 'hides', 'tabbed'] as const
const OPENING = ['opens', 'accepts'] as const

const drawnBy = ({ views = [], widgets = [] }: Contributes) => [
  ...views.map(view => ({ ...view, kind: 'view' })),
  ...widgets.map(widget => ({ ...widget, kind: 'widget' })),
]

const checkContent: Check = contributes => drawnBy(contributes).map(({ kind, id, rows, module }) =>
  (!rows === !module ? `${kind} ${id} needs "rows" or "module", not both` : undefined))

const misplaced = (view: View, fields: readonly (keyof View)[], takers: string): string[] =>
  fields.filter(field => view[field] !== undefined)
    .map(field => `view ${view.id} has "${field}", which only ${takers} takes`)

const checkPageFields: Check = ({ views = [] }) =>
  views.flatMap(view => (view.where === 'page' ? [] : [
    ...misplaced(view, PAGE_ONLY, 'a page view'),
    ...(view.in ? [] : misplaced(view, OPENING, 'a page view or a section')),
  ]))

const stemOf = (file: string): string => file.slice(0, file.lastIndexOf('.'))

const checkStyleNames: Check = contributes => {
  const drawn = drawnBy(contributes)
  const modules = drawn.flatMap(one => (one.module ? [stemOf(one.module)] : []))
  const styles = drawn.flatMap(one => one.style ?? [])
  return styles.filter(style => modules.includes(stemOf(style)))
    .map(style => `the style ${style} would be overwritten by the module of the same name`)
}

const checkAccepted: Check = ({ views = [] }, { manifest: { offers, asks = [] } }) =>
  views.map(({ accepts }) =>
    (accepts && !offers.includes(accepts) && !asks.includes(accepts) ? `does not offer or ask ${accepts}` : undefined))

const checkThemes: Check = ({ themes = [] }) => themes.flatMap(themeProblems)

const checkUniqueIds: Check = contributes => {
  const { ribbon = [], containers = [], status = [], themes = [] } = contributes
  const lists = { 'ribbon items': ribbon, containers, views: drawnBy(contributes), 'status items': status, themes }
  return Object.entries(lists).flatMap(([kind, list]) => {
    const ids = list.map(({ id }) => id)
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index)
    return repeated.map(id => `has duplicate ids in ${kind}: ${id}`)
  })
}

const checkReferences: Check = contributes => {
  const { ribbon = [], containers = [], views = [], empty = [], quickActions = [], status = [] } = contributes
  const sides = containers.filter(container => container.where === 'left')
  const pages = views.filter(view => view.where === 'page')
  const sections = views.filter((view: View) => view.in)
  return [
    ...ribbon.map(item => namesNo('container', item.left, sides)),
    ...views.map(view => namesNo('container', view.in, containers)),
    ...quickActions.map(action => namesNo('container', action.container, containers)),
    ...ribbon.map(item => namesNo('page', item.page, pages)),
    ...empty.map(entry => namesNo('section', entry.view, sections)),
    ...status.map(item => namesNo('section', item.view, views)),
  ]
}

const checkRibbonLeads: Check = ({ ribbon = [] }) =>
  ribbon.map(item => (item.left || item.page ? undefined : `ribbon item ${item.id} needs "left" or "page"`))

const checkPageNames: Check = ({ views = [] }) => {
  const known = [...PAGES, ...views.map(view => view.id)]
  const named = views.flatMap(view => view.pages ?? [])
  return named.filter(page => !isForeign(page) && !known.includes(page))
    .map(page => `refers to a page that does not exist: ${page}`)
}

const runsOf = ({ views = [], empty = [], quickActions = [], topActions = [] }: Contributes): Run[] => [
  ...views.flatMap(view => [...(view.actions ?? []), ...(view.menu ?? [])]),
  ...empty.flatMap(entry => entry.actions ?? []),
  ...quickActions,
  ...topActions,
]

const offered = (name: string, kind: Definition['kind'], { manifest, definitions }: PluginPackage) => {
  const isKind = definitions.some(definition => definition.name === name && definition.kind === kind)
  return isKind && manifest.offers.includes(name) ? undefined : `does not offer the ${kind} ${name}`
}

const checkQueries: Check = (contributes, plugin) => {
  const { ribbon = [], status = [], needsYou, search, sessions } = contributes
  const rows = drawnBy(contributes).map(one => one.rows)
  const badges = ribbon.map(item => item.badge)
  const asked = [needsYou, search?.query, sessions?.facts, sessions?.agents]
  const names = [...rows, ...badges, ...status.map(item => item.query), ...asked]
  return names.map(name => (name ? offered(name, 'query', plugin) : undefined))
}

const checkCommands: Check = (contributes, plugin) => {
  const ran = runsOf(contributes).flatMap(run => ('command' in run ? [run.command] : []))
  const made = (contributes.newWork ?? []).map(entry => entry.command)
  return [...ran, ...made].map(name => offered(name, 'command', plugin))
}

const checkAnnounced: Check = ({ announce = [], refreshOn = [] }, { manifest: { sends = [] } }) =>
  [...announce, ...refreshOn].map(name =>
    (sends.includes(name) ? undefined : `names the event ${name} but does not publish it`))

const checkNewWorkFields: Check = ({ newWork = [] }, { definitions }) =>
  newWork.flatMap(({ command }) => {
    const input = definitions.find(definition => definition.name === command)?.input
    const untitled = (input?.required ?? []).filter(name => {
      const field = input?.properties?.[name]
      return !field?.title || field.type !== 'string'
    })
    return untitled.map(name => `field ${name} of ${command} must be a string with a title`)
  })

const CHECKS: Check[] = [
  checkViewPlace,
  checkContent,
  checkPageFields,
  checkStyleNames,
  checkAccepted,
  checkUniqueIds,
  checkReferences,
  checkRibbonLeads,
  checkPageNames,
  checkQueries,
  checkCommands,
  checkAnnounced,
  checkNewWorkFields,
  checkThemes,
]

export const contributionProblems = (plugin: PluginPackage): string[] => {
  const { contributes } = plugin.manifest
  if (!contributes) return []
  const problems = CHECKS.flatMap(check => check(contributes, plugin))
  return [...new Set(problems.filter(problem => problem !== undefined))]
}
