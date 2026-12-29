import type { CSSProperties } from 'react'

import { PaneDivider } from '../atoms/pane-divider'
import type { Contributions } from '../domain/contributions'
import type { Told } from '../domain/history'
import { chosenTab } from '../domain/pane-tabs'
import { usePane } from '../hooks/use-pane'
import { Activity } from '../molecules/log-rows'
import { TabRow } from '../molecules/tab-row'
import { type RowsProps, SectionBody } from './view-section'

type Props = {
  tab?: string
  isWorking: boolean
  views: Contributions['views']
  rows: Omit<RowsProps, 'view'>
  isShown: boolean
  told: Told[]
  isToldRead: boolean
  onTab: (tab: string) => void
}

const ACTIVITY = 'Activity'
const HEIGHT = 272

export const BottomPanel = (props: Props) => {
  const { isShown, told, isToldRead, onTab, rows } = props
  const pane = usePane('bottom', HEIGHT, 'height').sized()
  if (!isShown) return null

  const added = props.views.filter(view => view.where === 'bottom')
  const tabs = [...added, { key: ACTIVITY, title: ACTIVITY }]
  const usual = (props.isWorking && added[0]?.key) || ACTIVITY
  const tab = chosenTab(tabs.map(one => one.key), props.tab, usual)
  const shown = added.find(view => view.key === tab)

  return (
    <section className="bottom" aria-label="Bottom panel"
      style={{ '--bottom-height': `${pane.width}px` } as CSSProperties}>
      <PaneDivider pane={pane} edge="top" label="Height of the bottom panel" />
      <TabRow tabs={tabs} chosen={tab} onTab={onTab} />
      <div className="bottom-body">
        {tab === ACTIVITY && isToldRead && <Activity told={told} />}
        {shown && <SectionBody key={shown.key} view={shown} {...rows} />}
      </div>
    </section>
  )
}
