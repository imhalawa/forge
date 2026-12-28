import {
  AlertRegular, ChevronRightRegular, DismissRegular, EyeRegular, HomeRegular, PlugConnectedRegular,
  TaskListSquareLtrRegular, WindowRegular,
} from '@fluentui/react-icons'

import { IconButton } from '../atoms/press-button'
import { HOME, type OpenPage } from '../domain/open-pages'

type Props = {
  pages: OpenPage[]
  current?: string
  isTreeShown: boolean
  onShowTree: () => void
  onClose: (hash: string) => void
}

const ICONS = {
  home: HomeRegular,
  work: TaskListSquareLtrRegular,
  review: EyeRegular,
  plugins: PlugConnectedRegular,
  notices: AlertRegular,
  view: WindowRegular,
}

export const PageTabs = ({ pages, current, isTreeShown, onShowTree, onClose }: Props) => (
  <nav className="tabs page-tabs" aria-label="Open pages">
    {!isTreeShown && (
      <button type="button" className="tool-button show-tree" onClick={onShowTree}>
        <ChevronRightRegular fontSize={16} aria-hidden="true" />Tasks
      </button>
    )}
    {[HOME, ...pages].map(({ hash, title, icon }) => {
      const Icon = ICONS[icon]
      return (
        <span key={hash} className="tab" data-current={hash === current}>
          <a href={hash} aria-current={hash === current ? 'page' : undefined} title={title}>
            <Icon fontSize={16} aria-hidden="true" /><span className="cut">{title}</span>
          </a>
          {hash !== HOME.hash && (
            <IconButton icon={<DismissRegular fontSize={12} />} label={`Close ${title}`}
              onPress={() => onClose(hash)} />
          )}
        </span>
      )
    })}
  </nav>
)
