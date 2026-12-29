import { titleIn } from './item-name'
import type { Session } from './session'
import { needsYouIn, sentence, wholeStanding, type WorkItem } from './work-item'

export type Need = { task: WorkItem; part: WorkItem; item: WorkItem; title: string; why: string }

const SENTENCE_END = /[.?!]$/

const rowsAbove = (from: WorkItem, wanted: WorkItem): WorkItem[] | undefined => {
  if (from.id === wanted.id) return []
  for (const child of from.items) {
    const found = rowsAbove(child, wanted)
    if (found) return [from, ...found]
  }
  return undefined
}

const titleOf = (part: WorkItem, item: WorkItem): string => {
  const title = titleIn(item.node.label)
  const above = rowsAbove(part, item)?.at(-1)
  const isRowOfIts = above && above.address === item.address && above.id !== part.id
  return isRowOfIts ? `${titleIn(above.node.label)}: ${title}` : title
}

const whyOf = (part: WorkItem, item: WorkItem): string => {
  const { note, state = '' } = item.node
  const reason = sentence(note ?? state)
  if (part.id === item.id) return reason
  const place = `“${titleIn(part.node.label)}”`
  if (!reason) return `In ${place}`
  return SENTENCE_END.test(reason) ? `${reason} In ${place}` : `${reason}, in ${place}`
}

export const needsOfPart = (task: WorkItem, part: WorkItem): Need[] =>
  needsYouIn(part).map(item => ({ task, part, item, title: titleOf(part, item), why: whyOf(part, item) }))

export const needsOfTask = (task: WorkItem): Need[] => {
  const inside = task.items.flatMap(part => needsOfPart(task, part))
  return inside.length > 0 ? inside : needsOfPart(task, task)
}

export type Waiting = { needs: Need[]; asking: Session[]; amount: number }

export const waitingOn = (tasks: WorkItem[], sessions: Session[]): Waiting => {
  const needs = tasks.flatMap(needsOfTask)
  const shown = new Set(needs.map(({ item }) => item.address))
  const asking = sessions.filter(({ address, standing }) => standing === 'needsYou' && !shown.has(address))
  return { needs, asking, amount: needs.length + asking.length }
}

export const isFinished = (item: WorkItem): boolean => wholeStanding(item) === 'finished'

export const finishedLast = (tasks: WorkItem[]): WorkItem[] =>
  [...tasks.filter(task => !isFinished(task)), ...tasks.filter(isFinished)]

export const partShown = (task: WorkItem, id?: string): WorkItem => {
  const { items } = task
  const asked = items.find(item => item.id === id || item.address === id)
  const urgent = items.find(item => needsYouIn(item).length > 0)
  return asked ?? urgent ?? items.find(item => !isFinished(item)) ?? items[0] ?? task
}
