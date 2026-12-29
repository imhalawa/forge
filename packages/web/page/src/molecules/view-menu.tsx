import { Menu, MenuItem, MenuList, MenuPopover, MenuTrigger, Tooltip, Button } from '@fluentui/react-components'
import {
  BookOpenRegular, CheckmarkCircleRegular, FullScreenMaximizeRegular, FullScreenMinimizeRegular, LayoutColumnTwoRegular,
  LayoutRowTwoRegular, OptionsRegular,
} from '@fluentui/react-icons'

import type { ReviewLayout } from '../hooks/use-review-layout'

type Props = {
  columns?: 'one' | 'two'
  layout: ReviewLayout
  onColumns: () => void
  isResolvedHidden: boolean
  onResolved: () => void
  onLayout: (next: ReviewLayout) => void
}

export const ViewMenu = ({ columns, layout, onColumns, onLayout, isResolvedHidden, onResolved }: Props) => (
  <Menu>
    <MenuTrigger disableButtonEnhancement>
      <Tooltip relationship="label" withArrow content="View">
        <Button appearance="subtle" size="small" className="press" icon={<OptionsRegular />} />
      </Tooltip>
    </MenuTrigger>
    <MenuPopover>
      <MenuList>
        {columns && (
          <MenuItem icon={columns === 'two' ? <LayoutRowTwoRegular /> : <LayoutColumnTwoRegular />}
            secondaryContent="v" onClick={onColumns}>
            {columns === 'two' ? 'Show in one column' : 'Show side by side'}
          </MenuItem>
        )}
        <MenuItem icon={<CheckmarkCircleRegular />} onClick={onResolved}>
          {isResolvedHidden ? 'Show resolved comments' : 'Hide resolved comments'}
        </MenuItem>
        <MenuItem icon={layout === 'full' ? <FullScreenMinimizeRegular /> : <FullScreenMaximizeRegular />}
          secondaryContent="f" onClick={() => onLayout('full')}>
          {layout === 'full' ? 'Leave full page' : 'Full page'}
        </MenuItem>
        <MenuItem icon={<BookOpenRegular />} secondaryContent="z" onClick={() => onLayout('zen')}>
          {layout === 'zen' ? 'Leave zen mode' : 'Zen mode'}
        </MenuItem>
      </MenuList>
    </MenuPopover>
  </Menu>
)
