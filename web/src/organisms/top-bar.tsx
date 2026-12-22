import { Badge } from '@fluentui/react-components'
import { AlignCenterVerticalRegular, ChatMultipleRegular, SettingsRegular, TaskListSquareLtrRegular } from '@fluentui/react-icons'

import type { AppOverview } from '../../../types'
import { Tool } from '../atoms/tool'
import { isWaiting } from '../library/runs'
import { NotificationCenter } from './notification-center'

const TABS = [
  { page: 'runs', label: 'Work', icon: TaskListSquareLtrRegular }, { page: 'chats', label: 'Chats', icon: ChatMultipleRegular }, { page: 'settings', label: 'Settings', icon: SettingsRegular },
] as const

export const waitingOnYou = (overview?: AppOverview) => ({
  runs: overview?.runs.filter(run => isWaiting(run, overview)).length ?? 0,
  chats: overview?.sessions.filter(session => session.chat?.state === 'waiting').length ?? 0,
  settings: 0,
})

export const TopBar = ({ page, overview, isZen, onZen }: { page: string; overview?: AppOverview; isZen: boolean; onZen: () => void }) => {
  const waiting = waitingOnYou(overview)
  return (
    <header className="top">
      <nav aria-label="Pages">{TABS.map(({ page: name, label, icon: Icon }) => (
        <a key={name} href={`#/${name}`} aria-current={page === name ? 'page' : undefined}>
          <Icon fontSize={20} />{label}
          {waiting[name] > 0 && <Badge size="medium" appearance="tint" color="warning" aria-label={`${waiting[name]} waiting on you`} title={`${waiting[name]} waiting on you`}>{waiting[name]}</Badge>}
        </a>
      ))}</nav>
      <span className="push" />
      <Tool icon={<AlignCenterVerticalRegular />} label="Zen mode, content in the centre" keys="z" isPressed={isZen} onPress={onZen} />
      <NotificationCenter overview={overview} />
    </header>
  )
}
