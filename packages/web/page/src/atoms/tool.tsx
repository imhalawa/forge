import { Button, ToggleButton, Tooltip } from '@fluentui/react-components'
import type { ReactElement } from 'react'

type ToolProps = {
  icon: ReactElement
  label: string
  keys?: string
  text?: string
  href?: string
  isMain?: boolean
  isPressed?: boolean
  isDisabled?: boolean
  onPress: () => void
}

export const Tool = (props: ToolProps) => {
  const { icon, label, keys, text, href, isMain, isPressed, isDisabled, onPress } = props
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
      {href
        ? <Button {...looks} as="a" href={href} target="_blank" rel="noreferrer">{text}</Button>
        : isPressed === undefined
          ? <Button {...looks}>{text}</Button>
          : <ToggleButton {...looks} checked={isPressed}>{text}</ToggleButton>}
    </Tooltip>
  )
}
