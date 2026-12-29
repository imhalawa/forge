import {
  Menu, MenuDivider, MenuItemCheckbox, MenuItemRadio, MenuList, MenuPopover, MenuTrigger, Switch, ToggleButton, Tooltip,
} from '@fluentui/react-components'
import { ColorRegular, WeatherMoonRegular, WeatherSunnyRegular } from '@fluentui/react-icons'
import { useEffect } from 'react'

import { type ChosenTheme, staleTheme } from '../domain/theme'
import { useTheme } from '../hooks/use-theme'

type Props = {
  themes: ChosenTheme[]
  plugins: { id: string; isOn: boolean; state: string }[]
  isRead: boolean
}

const FORGE = 'forge'

export const ThemePicker = ({ themes, plugins, isRead }: Props) => {
  const { mode, saved, chosen, keepTheme, keepMode } = useTheme()
  const stale = isRead ? staleTheme(chosen, themes, plugins) : undefined
  useEffect(() => {
    if (stale) keepTheme(stale.theme ?? null)
  }, [stale?.theme, Boolean(stale)])
  const listed = chosen && !themes.some(theme => theme.key === chosen.key) ? [...themes, chosen] : themes
  const choose = (key: string | undefined) => keepTheme(listed.find(theme => theme.key === key) ?? null)

  const picked = [chosen?.key ?? FORGE]
  const followed = saved === 'system' ? ['on'] : []

  return (
    <div className="theme-picker">
      <Menu checkedValues={{ theme: picked, system: followed }}
        onCheckedValueChange={(_, { name, checkedItems }) => {
          if (name === 'theme') return choose(checkedItems[0])
          keepMode(checkedItems.length > 0 ? 'system' : mode)
        }}>
        <MenuTrigger disableButtonEnhancement>
          <Tooltip content="Theme" relationship="label">
            <ToggleButton appearance="subtle" size="small" className="press" icon={<ColorRegular />} />
          </Tooltip>
        </MenuTrigger>
        <MenuPopover>
          <MenuList hasCheckmarks>
            <MenuItemRadio name="theme" value={FORGE}>Forge</MenuItemRadio>
            {listed.map(({ key, title }) => <MenuItemRadio key={key} name="theme" value={key}>{title}</MenuItemRadio>)}
            <MenuDivider />
            <MenuItemCheckbox name="system" value="on">Follow system light and dark</MenuItemCheckbox>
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
