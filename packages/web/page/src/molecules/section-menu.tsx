import { Button, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger } from '@fluentui/react-components'
import { MoreHorizontalRegular } from '@fluentui/react-icons'

export type MenuEntry = { label: string; isDisabled?: boolean; run: () => void }

export const SectionMenu = ({ title, entries }: { title: string; entries: MenuEntry[] }) => (
  <Menu>
    <MenuTrigger disableButtonEnhancement>
      <Button appearance="subtle" size="small" className="press" icon={<MoreHorizontalRegular />}
        aria-label={`More for ${title}`} title={`More for ${title}`} />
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
