import {
  Menu, MenuDivider, MenuItem, MenuItemRadio, MenuList, MenuPopover, MenuTrigger, Switch, ToggleButton, Tooltip,
} from '@fluentui/react-components'
import { ColorRegular, WeatherMoonRegular, WeatherSunnyRegular } from '@fluentui/react-icons'
import { useEffect } from 'react'

import { type ChosenTheme, staleTheme } from '../domain/theme'
import { useTheme } from '../hooks/use-theme'

type Props = {
  themes: ChosenTheme[]
  plugins: { id: string; state: string }[]
  isRead: boolean
}

const FORGE = 'forge'

export const ThemePicker = ({ themes, plugins, isRead }: Props) => {
  const { mode, chosen, keepTheme, keepMode } = useTheme()
  const stale = isRead ? staleTheme(chosen, themes, plugins) : undefined
  useEffect(() => {
    if (stale) keepTheme(stale.theme ?? null)
  }, [stale?.theme, Boolean(stale)])
  const choose = (key: string | undefined) => keepTheme(themes.find(theme => theme.key === key) ?? null)

  return (
    <div className="theme-picker">
      <Menu checkedValues={{ theme: [chosen?.key ?? FORGE] }}
        onCheckedValueChange={(_, data) => choose(data.checkedItems[0])}>
        <MenuTrigger disableButtonEnhancement>
          <Tooltip content="Theme" relationship="label">
            <ToggleButton appearance="subtle" size="small" className="press" icon={<ColorRegular />} />
          </Tooltip>
        </MenuTrigger>
        <MenuPopover>
          <MenuList hasCheckmarks>
            <MenuItemRadio name="theme" value={FORGE}>Forge</MenuItemRadio>
            {themes.map(({ key, title }) => <MenuItemRadio key={key} name="theme" value={key}>{title}</MenuItemRadio>)}
            <MenuDivider />
            <MenuItem onClick={() => keepMode('system')}>Follow system light and dark</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>
      <WeatherSunnyRegular aria-hidden fontSize={16} />
      <Switch aria-label="Dark mode" title="Dark mode" checked={mode === 'dark'}
        onChange={(_, data) => keepMode(data.checked ? 'dark' : 'light')} />
      <WeatherMoonRegular aria-hidden fontSize={16} />
    </div>
  )
}
