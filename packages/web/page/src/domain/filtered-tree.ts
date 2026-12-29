import type { DrawnNode, RowNode } from '@imhalawa/forge-sdk/work/tree-node'

const wordsOfRow = ({ label, state, note, people, counts, rows }: RowNode): string[] => [
  label,
  state ?? '',
  note ?? '',
  ...(people ?? []).map(person => person.name),
  ...(counts ?? []).map(count => count.text),
  ...(rows ?? []).flatMap(wordsOfRow),
]

const matches = ({ address, node }: DrawnNode, wanted: string): boolean =>
  [address, ...wordsOfRow(node)].join('\n').toLowerCase().includes(wanted)

const kept = (drawn: DrawnNode, wanted: string): DrawnNode | undefined => {
  if (matches(drawn, wanted)) return drawn
  const children = filterTree(drawn.children ?? [], wanted)
  return children.length > 0 ? { ...drawn, children } : undefined
}

export const filterTree = (nodes: DrawnNode[], filter: string): DrawnNode[] => {
  const wanted = filter.trim().toLowerCase()
  if (!wanted) return nodes
  return nodes.flatMap(node => kept(node, wanted) ?? [])
}
