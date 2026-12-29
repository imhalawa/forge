import type { Session } from './session'
import { everyItem, type WorkItem } from './work-item'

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
