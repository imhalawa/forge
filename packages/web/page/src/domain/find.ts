import type { Session } from '@imhalawa/forge-sdk/work/session'
import type { DrawnNode } from '@imhalawa/forge-sdk/work/tree-node'
import { everyItem, type WorkItem } from '@imhalawa/forge-sdk/work/work-item'

import { drawingProblem } from './drawable-rows'

const wordsOf = ({ address, node }: WorkItem): string[] => [
  address,
  node.label,
  node.state ?? '',
  node.note ?? '',
  ...(node.people ?? []).map(person => person.name),
]

const holds = (words: string[], wanted: string): boolean => words.join('\n').toLowerCase().includes(wanted)

const asWanted = (text: string): string => text.trim().toLowerCase()

export const tasksMatching = (tasks: WorkItem[], text: string): WorkItem[] =>
  tasks.filter(task => holds(everyItem(task).flatMap(wordsOf), asWanted(text)))

export const partMatching = (task: WorkItem, text: string): WorkItem | undefined => {
  const wanted = asWanted(text)
  if (!wanted || holds(wordsOf(task), wanted)) return undefined
  return task.items.find(item => holds(everyItem(item).flatMap(wordsOf), wanted))
}

export const sessionsMatching = (sessions: Session[], text: string): Session[] =>
  sessions.filter(({ node, folder = '' }) => holds([node.label, node.note ?? '', folder], asWanted(text)))

export const titlesMatching = <Kind extends { title: string; hint: string }>(kinds: Kind[], text: string): Kind[] =>
  kinds.filter(({ title, hint }) => holds([title, hint], asWanted(text)))

export type Answered = { plugin: string; pluginName: string; answer: unknown }

export type Found = { plugin: string; pluginName: string; roots: DrawnNode[] }

export const foundIn = (answers: Answered[]): Found[] =>
  answers.flatMap(({ plugin, pluginName, answer }) => {
    if (drawingProblem(answer)) return []
    const { roots } = answer as { roots: DrawnNode[] }
    return roots.length > 0 ? [{ plugin, pluginName, roots }] : []
  })
