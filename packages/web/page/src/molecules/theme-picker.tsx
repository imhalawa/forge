import {
  Menu, MenuDivider, MenuItem, MenuItemCheckbox, MenuItemRadio, MenuList, MenuPopover, MenuTrigger, Switch,
  ToggleButton, Tooltip,
} from '@fluentui/react-components'
import {
  AddRegular, ColorRegular, DeleteRegular, WeatherMoonRegular, WeatherSunnyRegular,
} from '@fluentui/react-icons'
import type { ListedTheme } from '@imhalawa/forge-sdk/theme-checks'
import { useEffect, useRef, useState } from 'react'

import { addTheme, call, toFailure } from '../core-client/core-client'
import { staleTheme } from '../domain/theme'
import { useAsked } from '../hooks/use-asked'
import { useTheme } from '../hooks/use-theme'
import { Confirm, type Question } from './confirm'

const FORGE = 'forge'

export const ThemePicker = () => {
  const { mode, saved, chosen, keepTheme, keepMode } = useTheme()
  const { value: themes, reload } = useAsked<ListedTheme[]>('themes.list')
  const [question, setQuestion] = useState<Question>()
  const picker = useRef<HTMLInputElement>(null)
  const stale = staleTheme(chosen, themes)
  useEffect(() => {
    if (stale) keepTheme(stale.theme ?? null)
  }, [stale?.theme, Boolean(stale)])

  const offered = themes ?? []
  const listed = chosen && !offered.some(theme => theme.id === chosen.id) ? [...offered, chosen] : offered
  const added = offered.filter(theme => !theme.isBuiltIn)
  const choose = (id: string | undefined) => keepTheme(listed.find(theme => theme.id === id) ?? null)

  const attempt = async (title: string, yes: string, work: () => Promise<unknown>, again: () => void) => {
    try {
      await work()
      await reload()
    } catch (error) {
      setQuestion({ title, text: toFailure(error).message, yes, run: again })
    }
  }
  const pick = () => picker.current?.click()
  const add = (file: File) => attempt('Theme not added', 'Choose another file', () => addTheme(file), pick)
  const remove = (id: string) => {
    const work = () => call('themes.remove', { theme: id })
    void attempt('Theme not removed', 'Try again', work, () => remove(id))
  }
  const askToRemove = ({ id, name }: ListedTheme) => setQuestion({
    title: `Remove ${name}`, text: 'To use it again, add its zip file.', yes: 'Remove', run: () => remove(id),
  })

  const picked = [chosen?.id ?? FORGE]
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
          <MenuList hasCheckmarks hasIcons>
            <MenuItemRadio name="theme" value={FORGE}>Forge</MenuItemRadio>
            {listed.map(({ id, name }) => <MenuItemRadio key={id} name="theme" value={id}>{name}</MenuItemRadio>)}
            <MenuDivider />
            <MenuItemCheckbox name="system" value="on">Follow system light and dark</MenuItemCheckbox>
            <MenuDivider />
            <MenuItem icon={<AddRegular />} onClick={pick}>Add a theme</MenuItem>
            {added.length > 0 && (
              <Menu>
                <MenuTrigger disableButtonEnhancement>
                  <MenuItem icon={<DeleteRegular />}>Remove a theme</MenuItem>
                </MenuTrigger>
                <MenuPopover>
                  <MenuList>
                    {added.map(theme => (
                      <MenuItem key={theme.id} onClick={() => askToRemove(theme)}>{theme.name}</MenuItem>
                    ))}
                  </MenuList>
                </MenuPopover>
              </Menu>
            )}
          </MenuList>
        </MenuPopover>
      </Menu>
      <input ref={picker} type="file" accept=".zip" hidden
        onChange={event => {
          const [file] = event.target.files ?? []
          event.target.value = ''
          if (file) void add(file)
        }} />
      <WeatherSunnyRegular aria-hidden fontSize={16} />
      <Switch aria-label="Dark mode" title="Dark mode" checked={mode === 'dark'}
        onChange={(_, data) => keepMode(data.checked ? 'dark' : 'light')} />
      <WeatherMoonRegular aria-hidden fontSize={16} />
      <Confirm question={question} onClose={() => setQuestion(undefined)} />
    </div>
  )
}
