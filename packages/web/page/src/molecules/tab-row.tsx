import { Tab as Choice, TabList } from '@fluentui/react-components'

export type Tab = { key: string; title: string }

type Props = { tabs: Tab[]; chosen: string; onTab: (key: string) => void }

export const TabRow = ({ tabs, chosen, onTab }: Props) => (
  <header className="tabs">
    <TabList size="small" selectedValue={chosen} onTabSelect={(_event, { value }) => onTab(String(value))}>
      {tabs.map(({ key, title }) => <Choice key={key} value={key}>{title}</Choice>)}
    </TabList>
  </header>
)
