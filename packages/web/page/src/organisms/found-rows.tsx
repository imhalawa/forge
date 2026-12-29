import { MenuGroup, MenuGroupHeader, MenuItem } from '@fluentui/react-components'
import { standingOf } from '@imhalawa/forge-sdk/work/work-item'

import { pluginIcon } from '../atoms/node-icon'
import { Standing } from '../atoms/standing'
import type { Found } from '../domain/find'

type Props = { found: Found[]; shown: string; onOpen: (address: string, url?: string) => void }

export const FoundRows = ({ found, shown, onOpen }: Props) => found.map(({ plugin, title, icon, roots }) => {
  const Icon = pluginIcon(icon)
  return (
    <MenuGroup key={plugin} className="found">
      <MenuGroupHeader className={title === shown ? 'sr-only' : undefined}>{title}</MenuGroupHeader>
      {roots.map(({ address, node }) => (
        <MenuItem key={address} className="choice" onClick={() => onOpen(address, node.url)}>
          <span className="with-icon choice-name">
            <Icon className="muted" fontSize={16} aria-hidden="true" /><span className="wrap">{node.label}</span>
          </span>
          {node.state && <Standing standing={standingOf(node)} reason={node.state} />}
          {node.note && <span className="muted choice-more">{node.note}</span>}
        </MenuItem>
      ))}
    </MenuGroup>
  )
})
