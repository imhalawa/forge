import type { Iconed, Run } from '@imhalawa/forge-sdk/contributes'

import { pluginIcon } from '../atoms/node-icon'
import { IconButton, PressButton } from '../atoms/press-button'
import type { Added } from '../domain/contributions'

type Props = { actions: Added<Iconed>[]; onRun: (run: Run) => void; isIconOnly?: boolean }

export const RunButtons = ({ actions, onRun, isIconOnly }: Props) => actions.map(action => {
  const Icon = pluginIcon(action.icon)
  const icon = <Icon fontSize={16} aria-hidden="true" />
  return isIconOnly
    ? <IconButton key={action.key} icon={icon} label={action.title} onPress={() => onRun(action)} />
    : <PressButton key={action.key} icon={icon} onPress={() => onRun(action)}>{action.title}</PressButton>
})
