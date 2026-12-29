import type { Kit } from '../../kit'
import { flatten, type DrawnNode, type NodeAction, type NodeRow, type Row } from '../domain/tree-rows'

export type Drawing = {
  roots: DrawnNode[]
  folds: Record<string, boolean>
  isCoreDown: boolean
  problem?: string
}

export type Presses = {
  toggle: (id: string, isOpen: boolean) => unknown
  act: (address: string, action: NodeAction) => unknown
  openLink: (url: string) => unknown
  openWeb: (about?: string) => unknown
}

const HOW_TO_START = 'To start it, run "bun run start" in the Forge folder.'

const TONES = { neutral: 'muted', active: 'info', good: 'success', bad: 'danger', attention: 'warning' } as const

const countsText = (node: NodeRow): string =>
  (node.counts ?? []).map(count => (count.label ? `${count.label} ${count.text}` : count.text)).join(', ')

const detail = (kit: Kit, row: Row, presses: Presses) => {
  const { Box, Text, Action, Tag } = kit
  const { id, address, node, isOld } = row
  const counts = countsText(node)
  const url = node.url

  return (
    <Box key={`detail:${id}`} flexDirection="row" flexWrap="wrap" columnGap={2} rowGap={1}>
      {node.state && <Tag id={`state:${id}`} text={node.state} tone={TONES[node.tone ?? 'neutral']} />}
      {counts && <Text dimColor>{counts}</Text>}
      {node.note && <Text dimColor>{node.note}</Text>}
      {isOld && <Text dimColor>Outdated: its plugin is not responding</Text>}
      {(node.actions ?? []).map((action, index) => (
        <Action id={`act:${id}:${index}`} label={action.label} onPress={() => presses.act(address, action)} />
      ))}
      {url && <Action id={`link:${id}`} label="Open link" onPress={() => presses.openLink(url)} />}
      <Action id={`web:${id}`} label="Open in Forge" onPress={() => presses.openWeb(address)} />
    </Box>
  )
}

const treeRow = (kit: Kit, row: Row, presses: Presses) => {
  const { TreeRow } = kit
  const { id, node, depth, last, hasChildren, isOpen } = row
  const chevron = hasChildren ? { open: isOpen, onToggle: () => presses.toggle(id, isOpen) } : undefined

  return (
    <TreeRow
      id={id}
      name={node.label}
      depth={depth}
      last={last}
      selected={false}
      chevron={chevron}
      detail={detail(kit, row, presses)}
    />
  )
}

export const pane = (kit: Kit, { roots, folds, isCoreDown, problem }: Drawing, presses: Presses) => {
  const { Box, Text, Notice, Action } = kit
  if (isCoreDown) {
    return <Notice id="down" tone="warning" title="Forge is not running." text={HOW_TO_START} />
  }

  const rows = flatten(roots, folds)
  return (
    <Box flexDirection="column" rowGap={1}>
      {problem && <Notice id="problem" tone="danger" text={problem} />}
      {rows.length === 0 && !problem && <Text dimColor>Nothing to show yet.</Text>}
      <Box flexDirection="column">{rows.map(row => treeRow(kit, row, presses))}</Box>
      <Action id="open-web" label="Open Forge in the browser" onPress={() => presses.openWeb()} />
    </Box>
  )
}
