import type { Contributions } from '../domain/contributions'
import { chosenTab } from '../domain/pane-tabs'
import { useKept } from './use-kept'

export const CHAT = 'Chat'

export const useRightPane = (containers: Contributions['containers']) => {
  const [kept, choose] = useKept('right-tab', CHAT)
  const added = containers.filter(one => one.where === 'right')
  const tabs = [{ key: CHAT, title: CHAT }, ...added.map(({ key, title }) => ({ key, title }))]
  const chosen = chosenTab(tabs.map(tab => tab.key), kept, CHAT)
  return { tabs, chosen, choose, container: added.find(one => one.key === chosen) }
}
