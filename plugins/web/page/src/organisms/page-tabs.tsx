import { ChevronRightRegular, DismissRegular } from '@fluentui/react-icons'

import { IconButton } from '../atoms/press-button'
import { PAGE_ICONS } from '../atoms/page-icons'
import type { OpenPage } from '../domain/open-pages'

type Props = {
  pages: OpenPage[]
  current?: string
  isTreeShown: boolean
  onShowTree: () => void
  onClose: (hash: string) => void
}

export const PageTabs = ({ pages, current, isTreeShown, onShowTree, onClose }: Props) => {
  if (pages.length === 0 && isTreeShown) return null
  return (
    <nav className="tabs page-tabs" aria-label="Open pages">
      {!isTreeShown && (
        <IconButton icon={<ChevronRightRegular fontSize={16} />} label="Show the tasks" onPress={onShowTree} />
      )}
      {pages.map(({ hash, title, icon }) => {
        const Icon = PAGE_ICONS[icon]
        return (
          <span key={hash} className="tab" data-current={hash === current}>
            <a href={hash} aria-current={hash === current ? 'page' : undefined} title={title}>
              <Icon fontSize={16} aria-hidden="true" /><span className="cut">{title}</span>
            </a>
            <IconButton icon={<DismissRegular fontSize={12} />} label={`Close ${title}`}
              onPress={() => onClose(hash)} />
          </span>
        )
      })}
    </nav>
  )
}
