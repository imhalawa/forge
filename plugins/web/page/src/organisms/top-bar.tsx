import { Badge } from '@fluentui/react-components'
import { AlertRegular, PlugConnectedRegular, TaskListSquareLtrRegular } from '@fluentui/react-icons'

const TABS = [
  { page: 'work', label: 'Work', icon: TaskListSquareLtrRegular },
  { page: 'plugins', label: 'Plugins', icon: PlugConnectedRegular },
  { page: 'notices', label: 'Notices', icon: AlertRegular },
] as const

export const TopBar = ({ page, amount }: { page: string; amount: number }) => (
  <header className="top">
    <nav aria-label="Pages">
      {TABS.map(({ page: name, label, icon: Icon }) => (
        <a key={name} href={`#/${name}`} aria-current={page === name ? 'page' : undefined}>
          <Icon fontSize={20} aria-hidden="true" />
          {label}
          {name === 'notices' && amount > 0 && (
            <Badge size="large" appearance="tint" color="warning" aria-label={`${amount} notices`}>{amount}</Badge>
          )}
        </a>
      ))}
    </nav>
  </header>
)
