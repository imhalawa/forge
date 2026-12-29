import type { DrawnNode, RowNode } from '@imhalawa/forge-sdk/work/tree-node'

const needsLook = ({ tone, rows = [] }: RowNode): boolean =>
  tone === 'attention' || tone === 'bad' || rows.some(needsLook)

const holdsSomethingToLookAt = ({ node, children = [] }: DrawnNode): boolean =>
  needsLook(node) || children.some(holdsSomethingToLookAt)

export const startsOpen = (node: RowNode, children: DrawnNode[]): boolean => {
  const isFinished = node.tone === 'good'
  const rows = node.rows ?? []
  return !isFinished || rows.some(needsLook) || children.some(holdsSomethingToLookAt)
}
