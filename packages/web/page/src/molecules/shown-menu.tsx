import { Button, Menu, MenuItemCheckbox, MenuList, MenuPopover, MenuTrigger } from '@fluentui/react-components'
import { MoreHorizontalRegular } from '@fluentui/react-icons'

type Item = { key: string; title: string }
type Props = { title: string; items: Item[]; shown: string[]; onToggle: (key: string) => void }

export const ShownMenu = ({ title, items, shown, onToggle }: Props) => (
  <Menu checkedValues={{ shown }}
    onCheckedValueChange={(_event, { checkedItems }) => {
      const changed = items.find(({ key }) => shown.includes(key) !== checkedItems.includes(key))
      if (changed) onToggle(changed.key)
    }}>
    <MenuTrigger disableButtonEnhancement>
      <Button appearance="subtle" size="small" className="press" icon={<MoreHorizontalRegular />}
        aria-label={`Sections of ${title}`} title={`Sections of ${title}`} />
    </MenuTrigger>
    <MenuPopover>
      <MenuList>
        {items.map(item => (
          <MenuItemCheckbox key={item.key} name="shown" value={item.key}>{item.title}</MenuItemCheckbox>
        ))}
      </MenuList>
    </MenuPopover>
  </Menu>
)
