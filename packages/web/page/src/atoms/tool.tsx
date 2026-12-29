import { Button, ToggleButton, Tooltip } from '@fluentui/react-components'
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

export const Tool = ({ icon, label, keys, text, isMain, isPressed, isDisabled, onPress }: ToolProps) => {
  const looks = {
    size: 'small',
    className: 'press',
    appearance: isMain ? 'primary' : 'subtle',
    icon,
    disabledFocusable: isDisabled,
    onClick: onPress,
  } as const
  return (
    <Tooltip relationship="label" withArrow content={keys ? `${label} (${keys})` : label}>
      {isPressed === undefined
        ? <Button {...looks}>{text}</Button>
        : <ToggleButton {...looks} checked={isPressed}>{text}</ToggleButton>}
    </Tooltip>
  )
}
