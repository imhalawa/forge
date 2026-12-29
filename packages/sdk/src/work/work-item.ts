import type { DrawnNode, RowNode } from './tree-node'

export type WorkItem = {
  id: string
  address: string
  node: RowNode
  isOld?: boolean
  isReference?: boolean
  items: WorkItem[]
}

export type Standing = 'failed' | 'needsYou' | 'working' | 'finished' | 'waiting'

export const STANDING_WORDS: Record<Standing, string> = {
  failed: 'Failed',
  needsYou: 'Needs input',
  working: 'Working',
  finished: 'Done',
  waiting: 'Not started',
}

const WORST_FIRST: Standing[] = ['failed', 'needsYou', 'working', 'waiting', 'finished']
const FINISHED_ICONS = new Set(['done', 'merged', 'delivered', 'confirmed'])

const rowItem = (node: RowNode, address: string, id: string): WorkItem => ({
  id,
  address,
  node,
  items: (node.rows ?? []).map((row, index) => rowItem(row, address, `${id} ${index}`)),
})

export const taskHash = (task: string, item?: string): string => {
  const base = `#/work/${encodeURIComponent(task)}`
  return item && item !== task ? `${base}/${encodeURIComponent(item)}` : base
}

export const itemOf = (drawn: DrawnNode): WorkItem => {
  const { address, node, isOld, isReference, children = [] } = drawn
  const own = rowItem(node, address, address)
  return { ...own, isOld, isReference, items: [...own.items, ...children.map(itemOf)] }
}

export const everyItem = (item: WorkItem): WorkItem[] => [item, ...item.items.flatMap(everyItem)]

export const standingOf = ({ tone, icon = '' }: RowNode): Standing => {
  if (tone === 'bad') return 'failed'
  if (tone === 'attention') return 'needsYou'
  if (FINISHED_ICONS.has(icon)) return 'finished'
  return tone === 'active' || tone === 'good' ? 'working' : 'waiting'
}

export const worstOf = (standings: Standing[]): Standing =>
  WORST_FIRST.find(standing => standings.includes(standing)) ?? 'waiting'

export const wholeStanding = (item: WorkItem): Standing => {
  const own = standingOf(item.node)
  if (item.items.length === 0) return own

  const inside = item.items.filter(child => !child.isReference).map(wholeStanding)
  const worst = worstOf(inside)
  if (worst === 'finished') return own === 'finished' ? own : worstOf([own, worst])
  if (own === 'finished' && worst === 'waiting') return own
  return worst === 'waiting' ? own : worst
}

export const needsYouIn = (item: WorkItem): WorkItem[] => {
  if (item.isReference) return []
  const inside = item.items.flatMap(needsYouIn)
  if (inside.length > 0) return inside
  return standingOf(item.node) === 'needsYou' ? [item] : []
}

export const toldBy = (item: WorkItem): string => {
  const standing = wholeStanding(item)
  if (standing === 'finished' || standing === 'failed') return STANDING_WORDS[standing]
  const teller = everyItem(item)
    .toReversed()
    .find(({ node, isReference }) => !isReference && node.state && standingOf(node) === standing)
  return sentence(teller?.node.state ?? STANDING_WORDS[standing])
}

export const sentence = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

export const finishedParts = ({ items }: WorkItem): number =>
  items.filter(item => wholeStanding(item) === 'finished').length

export const taskWith = (tasks: WorkItem[], address: string): WorkItem | undefined =>
  tasks.find(task => task.address === address)
  ?? tasks.find(task => everyItem(task).some(item => item.address === address))

export const addressesIn = (item: WorkItem): string[] => [...new Set(everyItem(item).map(({ address }) => address))]
