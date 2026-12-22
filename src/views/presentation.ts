import type { Registry, TrackedItem } from '../../types'
import { problemsOf } from '../state/json-schema'
import type { View } from '../state/tree'
import { ticketUrl } from './links'
import type { Node } from './nodes'
import { TREE_SCHEMA } from './tree-schema'

const MOST_NAME_WORDS = 5

export const schemaBreaks = (roots: Node[]): string[] => roots.flatMap(root => problemsOf(JSON.parse(JSON.stringify(root)), TREE_SCHEMA))

const ticketsOf = (run: string, { plan }: Registry): string[] =>
  [...new Set([run, ...(plan?.prs ?? []).map(planRow => planRow.subTask), ...(plan?.tasks ?? []).map(task => task.key)])]

export const unreadTickets = (run: string, registry: Registry, items: Record<string, TrackedItem> = {}): string[] =>
  ticketsOf(run, registry).filter(key => !items[key]?.summary)

export const presentationBreaks = (view: View, tree: Node): string[] => {
  const { plan } = view.registry
  if (!plan) return []
  return [
    ...unreadTickets(view.key, view.registry, view.jira).map(key => `${key} has no title from Jira`),
    ...(ticketUrl(plan.trackerUrl, view.key) ? [] : ['The tickets have no link: the plan has no trackerUrl']),
    ...plan.prs.flatMap(({ pr, name }) => {
      if (!name) return [`${pr} has no name`]
      return name.trim().split(' ').length > MOST_NAME_WORDS ? [`The name of ${pr} is longer than ${MOST_NAME_WORDS} words: ${name}`] : []
    }),
    ...schemaBreaks([tree]).map(problem => `A row does not match the tree schema: ${problem}`),
  ]
}
