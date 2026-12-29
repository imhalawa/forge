import { Button, Menu, MenuItemRadio, MenuList, MenuPopover, MenuTrigger, Tooltip } from '@fluentui/react-components'
import { FilterFilled, FilterRegular } from '@fluentui/react-icons'

import { FILE_FILTERS, type FileFilter } from '../domain/file-filter'

type Props = { filter: FileFilter; onFilter: (filter: FileFilter) => void }

export const FilterMenu = ({ filter, onFilter }: Props) => {
  const label = `Filter: ${FILE_FILTERS[filter].toLowerCase()}`
  return (
    <Menu checkedValues={{ filter: [filter] }}
      onCheckedValueChange={(_event, data) => onFilter(data.checkedItems[0] as FileFilter)}>
      <MenuTrigger disableButtonEnhancement>
        <Tooltip relationship="label" withArrow content={label}>
          <Button size="small" appearance="subtle" className="press"
            icon={filter === 'all' ? <FilterRegular /> : <FilterFilled />} />
        </Tooltip>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          {Object.entries(FILE_FILTERS).map(([value, name]) => (
            <MenuItemRadio key={value} name="filter" value={value}>{name}</MenuItemRadio>
          ))}
        </MenuList>
      </MenuPopover>
    </Menu>
  )
}
