import {
  Badge, Button, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger, ProgressBar, Toolbar, Tooltip,
} from '@fluentui/react-components'
import { useSyncExternalStore } from 'react'

import { Tool } from '../atoms/tool'
import type { HeaderAction, PageHeader as Header } from '../domain/shell'
import { headers } from '../domain/shell-stores'
import { PAGE_LAYOUT } from '../hooks/use-shell'
import { useShared } from '../hooks/use-kept'
import '../module.css'

const ActionMenu = ({ label, icon, items }: HeaderAction) => (
  <Menu>
    <MenuTrigger disableButtonEnhancement>
      <Tooltip relationship="label" withArrow content={label}>
        <Button size="small" appearance="subtle" className="press" icon={icon} />
      </Tooltip>
    </MenuTrigger>
    <MenuPopover>
      <MenuList>
        {items!.map(item => (
          <MenuItem key={item.id} icon={item.icon} secondaryContent={item.keys} onClick={item.press}>
            {item.label}
          </MenuItem>
        ))}
      </MenuList>
    </MenuPopover>
  </Menu>
)

const Action = (action: HeaderAction) => (
  <>
    {action.note && <span className="muted page-note">{action.note}</span>}
    {action.items
      ? <ActionMenu {...action} />
      : <Tool icon={action.icon} label={action.label} keys={action.keys} text={action.text} isMain={action.isMain}
          href={action.href} isDisabled={action.isDisabled} onPress={() => action.press?.()} />}
  </>
)

const headingClass = (isNamed: boolean | undefined, layout: string) => {
  if (isNamed) return 'wrap'
  return layout === 'page' ? 'sr-only' : 'cut'
}

const Title = ({ name, isNamed, about, tooltip, layout }: Header & { layout: string }) => (
  <div className="page-title" data-named={isNamed || undefined} title={tooltip}>
    <h1 className={headingClass(isNamed, layout)}>{name}</h1>
    {about && <span className="muted cut">{about}</span>}
  </div>
)

export const PageHeader = ({ view, extra }: { view: string; extra?: HeaderAction }) => {
  const header = useSyncExternalStore(headers.subscribe, () => headers.get(view))
  const [layout] = useShared<string>(PAGE_LAYOUT, 'page')
  if (!header) return null
  const { progress, marks = [] } = header
  const actions = extra ? [[extra], ...header.actions] : header.actions

  return (
    <Toolbar as="div" className="page-bar" aria-label={header.name}>
      {layout !== 'zen' && <Title {...header} layout={layout} />}
      {progress && (
        <span className="page-progress">
          <ProgressBar value={progress.value} max={progress.max} thickness="large" color="success"
            aria-label={progress.label ?? progress.text} />
          <span>{progress.text}</span>
        </span>
      )}
      {marks.map(mark => <Badge appearance="ghost" key={mark.text} className="count">{mark.icon}{mark.text}</Badge>)}
      <span className="push" />
      {actions.map((group, index) => (
        <span key={index} className={index < actions.length - 1 ? 'tool-group' : 'page-actions'}>
          {group.map(action => <Action key={action.id} {...action} />)}
        </span>
      ))}
    </Toolbar>
  )
}
