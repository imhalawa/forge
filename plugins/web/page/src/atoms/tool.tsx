import { Button, Tooltip } from '@fluentui/react-components'
import type { ReactElement } from 'react'

type ToolProps = {
  icon: ReactElement
  label: string
  keys?: string
  text?: string
  isMain?: boolean
  isPressed?: boolean
  isDisabled?: boolean
  onPress: () => void
}

export const Tool = ({ icon, label, keys, text, isMain, isPressed, isDisabled, onPress }: ToolProps) => (
  <Tooltip relationship="label" withArrow content={keys ? `${label} (${keys})` : label}>
    <Button size="small" appearance={isMain ? 'primary' : 'subtle'} icon={icon} aria-pressed={isPressed}
      disabledFocusable={isDisabled} onClick={onPress}>{text}</Button>
  </Tooltip>
)
