export type CommandAction = {
  label: string
  command: string
  address?: string
  input?: unknown
  confirm?: string
}

export type NodeAction = CommandAction | { label: string; open: string }

export type NodeRow = {
  label: string
  state?: string
  tone?: 'neutral' | 'active' | 'good' | 'bad' | 'attention'
  url?: string
  note?: string
  counts?: { text: string; label?: string }[]
  actions?: NodeAction[]
  rows?: NodeRow[]
}

export type DrawnNode = {
  address: string
  node: NodeRow
  isOld?: boolean
  isReference?: boolean
  children?: DrawnNode[]
}

export type Row = {
  id: string
  address: string
  node: NodeRow
  depth: number
  last: boolean[]
  hasChildren: boolean
  isOpen: boolean
  isOld: boolean
}

const WEB_PROTOCOLS = ['http:', 'https:']

export const isWebUrl = (url: unknown): url is string =>
  typeof url === 'string' && URL.canParse(url) && WEB_PROTOCOLS.includes(new URL(url).protocol)

type Branch = {
  address: string
  node: NodeRow
  isOld: boolean
  children: Branch[]
}

const branchOfRow = (address: string, node: NodeRow, isOld: boolean): Branch => ({
  address,
  node,
  isOld,
  children: (node.rows ?? []).map(row => branchOfRow(address, row, isOld)),
})

const branchOf = ({ address, node, isOld = false, isReference, children = [] }: DrawnNode): Branch => {
  const own = branchOfRow(address, node, isOld)
  if (isReference) return { ...own, children: [] }
  return { ...own, children: [...own.children, ...children.map(branchOf)] }
}

const rowsOf = (branch: Branch, folds: Record<string, boolean>, id: string, last: boolean[]): Row[] => {
  const { address, node, isOld, children } = branch
  const isOpen = folds[id] ?? true
  const row = { id, address, node, isOld, isOpen, last, depth: last.length, hasChildren: children.length > 0 }
  if (!isOpen) return [row]

  const below = children.flatMap((child, index) => {
    const isLast = index === children.length - 1
    return rowsOf(child, folds, `${id}/${index}:${child.address}`, [...last, isLast])
  })
  return [row, ...below]
}

export const flatten = (roots: DrawnNode[], folds: Record<string, boolean>): Row[] =>
  roots.flatMap(root => rowsOf(branchOf(root), folds, root.address, []))
