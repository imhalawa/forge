import { MenuGroup, MenuGroupHeader, MenuItem } from '@fluentui/react-components'

import type { Found } from '../domain/find'

type Props = { found: Found[]; onOpen: (address: string) => void }

export const FoundRows = ({ found, onOpen }: Props) => found.map(({ plugin, pluginName, roots }) => (
  <MenuGroup key={plugin} className="found">
    <MenuGroupHeader>{pluginName}</MenuGroupHeader>
    {roots.map(({ address, node }) => (
      <MenuItem key={address} className="choice" subText={node.note} onClick={() => onOpen(address)}>
        {node.label}
      </MenuItem>
    ))}
  </MenuGroup>
))
