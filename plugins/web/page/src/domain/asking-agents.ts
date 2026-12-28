import { type Link, type Session, sessionsFor } from './session'
import { addressesIn, type WorkItem } from './work-item'

export const CHAT_QUERY = 'read-session-chat'

const askingItem = ({ address, node }: Session): WorkItem => ({
  id: address,
  address,
  node: { ...node, actions: [{ label: 'Answer', request: CHAT_QUERY }] },
  items: [],
})

export const withAskingAgents = (tasks: WorkItem[], sessions: Session[], links: Link[]): WorkItem[] => {
  const waiting = new Map(
    sessions.filter(session => session.standing === 'needsYou').map(session => [session.address, session]),
  )

  const withOwn = (item: WorkItem, addresses: string[]): WorkItem => {
    const own = sessionsFor([...waiting.values()], links, addresses)
    own.forEach(({ address }) => waiting.delete(address))
    return own.length > 0 ? { ...item, items: [...own.map(askingItem), ...item.items] } : item
  }

  return tasks.map(task => {
    const items = task.items.map(part => withOwn(part, addressesIn(part)))
    return withOwn({ ...task, items }, [task.address])
  })
}
