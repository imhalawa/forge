import { Menu, MenuItem, MenuList, MenuPopover, MenuTrigger } from '@fluentui/react-components'
import { MoreHorizontalRegular } from '@fluentui/react-icons'

export type MenuEntry = { label: string; isDisabled?: boolean; run: () => void }

export const SectionMenu = ({ title, entries }: { title: string; entries: MenuEntry[] }) => (
  <Menu>
    <MenuTrigger disableButtonEnhancement>
      <button type="button" className="icon-button" aria-label={`More for ${title}`} title={`More for ${title}`}>
        <MoreHorizontalRegular fontSize={16} aria-hidden="true" />
      </button>
    </MenuTrigger>
    <MenuPopover>
      <MenuList>
        {entries.map(({ label, isDisabled, run }) => (
          <MenuItem key={label} disabled={isDisabled} onClick={run}>{label}</MenuItem>
        ))}
      </MenuList>
    </MenuPopover>
  </Menu>
)
