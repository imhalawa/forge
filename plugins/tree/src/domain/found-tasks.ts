import { titleIn } from '@imhalawa/forge-sdk/work/item-name'
import {
  everyItem, type Standing, taskHash, toldBy, wholeStanding, type WorkItem,
} from '@imhalawa/forge-sdk/work/work-item'

const SHOWN_AS: Record<Standing, { tone?: string; icon?: string }> = {
  failed: { tone: 'bad' },
  needsYou: { tone: 'attention' },
  working: { tone: 'active' },
  finished: { icon: 'done' },
  waiting: {},
}

const wordsOf = ({ address, node }: WorkItem): string[] => [
  address,
  node.label,
  node.state ?? '',
  node.note ?? '',
  ...(node.people ?? []).map(person => person.name),
]

const holds = (item: WorkItem, wanted: string): boolean => wordsOf(item).join('\n').toLowerCase().includes(wanted)

const partMatching = (task: WorkItem, wanted: string): WorkItem | undefined => {
  if (!wanted || holds(task, wanted)) return undefined
  return task.items.find(item => everyItem(item).some(one => holds(one, wanted)))
}

export const foundTasks = (tasks: WorkItem[], text: string) => {
  const wanted = text.trim().toLowerCase()
  const matching = tasks.filter(task => everyItem(task).some(item => holds(item, wanted)))
  return matching.map(task => {
    const part = partMatching(task, wanted)
    const node = {
      label: titleIn(task.node.label),
      note: part && titleIn(part.node.label),
      state: toldBy(task),
      url: taskHash(task.address, part?.id),
      ...SHOWN_AS[wholeStanding(task)],
    }
    return { address: task.address, node }
  })
}
