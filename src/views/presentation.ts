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
    ...plan.prs.flatMap(({ pr, subTask, name }) => {
      const lane = view.registry.lanes.find(candidate => candidate.pr === pr && candidate.state !== 'dropped')
      const label = lane?.prNumber ? `Pull request #${lane.prNumber}` : `The change for ${subTask} (${pr})`
      return [
        ...(lane?.prNumber && !lane.prUrl ? [`${label} has no link`] : []),
        ...(name ? [] : [`${label} has no name`]),
        ...(name && name.trim().split(' ').length > MOST_NAME_WORDS ? [`${label} has a name longer than ${MOST_NAME_WORDS} words: ${name}`] : []),
      ]
    }),
    ...schemaBreaks([tree]).map(problem => `A row does not match the tree schema: ${problem}`),
  ]
}
