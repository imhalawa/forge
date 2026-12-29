export type MarkdownNode = {
  type: string
  tagName?: string
  value?: string
  children?: MarkdownNode[]
  data?: { hProperties?: Record<string, string> }
}

export const plainText = (node: MarkdownNode): string => node.value ?? node.children?.map(plainText).join('') ?? ''

const textNode = (value: string): MarkdownNode => ({ type: 'text', value })

const withBreaks = (node: MarkdownNode): MarkdownNode[] => {
  if (node.type !== 'text') return [node]
  const [first = '', ...rest] = (node.value ?? '').split('\n')
  return [textNode(first), ...rest.flatMap(line => [{ type: 'break' }, textNode(line)])]
}

const labelCells = ({ children = [] }: MarkdownNode) => {
  const [head, ...rows] = children
  const heads = head?.children?.map(plainText) ?? []
  for (const row of rows) {
    row.children?.forEach((cell, index) => {
      cell.data = { hProperties: { 'data-head': heads[index] ?? '' } }
    })
  }
}

const shape = (node: MarkdownNode) => {
  if (node.type === 'table') labelCells(node)
  if (!node.children) return
  node.children = node.children.flatMap(withBreaks)
  node.children.forEach(shape)
}

export const keptBreaks = () => shape

const isLineEnd = ({ type, value }: MarkdownNode) => type === 'text' && value === '\n'

const tidy = (node: MarkdownNode) => {
  if (!node.children) return
  node.children = node.children.filter(child => !isLineEnd(child))
  const last = node.children.at(-1)
  if (node.tagName === 'code' && last?.value) last.value = last.value.replace(/\n$/u, '')
  node.children.forEach(tidy)
}

export const noLineEnds = () => tidy
