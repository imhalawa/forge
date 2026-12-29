import { Link } from '@fluentui/react-components'
import { DismissRegular } from '@fluentui/react-icons'

import { IconButton } from '../atoms/press-button'
import { pluginIcon } from '../atoms/node-icon'
import { PAGE_ICONS } from '../atoms/page-icons'
import type { OpenPage } from '../domain/open-pages'

type Props = {
  pages: OpenPage[]
  current?: string
  onClose: (hash: string) => void
}

export const PageTabs = ({ pages, current, onClose }: Props) => {
  if (pages.length === 0) return null
  return (
    <nav className="tabs page-tabs" aria-label="Open pages">
      {pages.map(({ hash, title, icon, titleKey }) => {
        const Icon = titleKey ? pluginIcon(icon) : PAGE_ICONS[icon as keyof typeof PAGE_ICONS]
        return (
          <span key={hash} className="tab" data-current={hash === current}>
            <Link href={hash} appearance="subtle" aria-current={hash === current ? 'page' : undefined} title={title}>
              <Icon fontSize={16} aria-hidden="true" /><span className="cut">{title}</span>
            </Link>
            <IconButton icon={<DismissRegular fontSize={12} />} label={`Close ${title}`}
              onPress={() => onClose(hash)} />
          </span>
        )
      })}
    </nav>
  )
}
