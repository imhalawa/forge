import type { Contributions } from '../domain/contributions'
import { sectionsIn } from '../domain/left-pane'
import { chosenTab } from '../domain/pane-tabs'
import { useKept } from './use-kept'

export const useRightPane = ({ containers, views }: Contributions) => {
  const [kept, choose] = useKept('right-tab', '')
  const added = containers.filter(one => one.where === 'right')
  const tabs = added.map(({ key, title }) => ({ key, title }))
  const chosen = chosenTab(tabs.map(tab => tab.key), kept, tabs[0]?.key ?? '')
  const lead = added[0] && sectionsIn(added[0].key, views)[0]
  return { tabs, chosen, choose, lead, container: added.find(one => one.key === chosen) }
}
