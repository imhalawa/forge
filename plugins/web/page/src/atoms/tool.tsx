import { Tooltip } from '@fluentui/react-components'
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

const looksOf = (text?: string, isMain?: boolean): string => {
  const tone = isMain ? 'main' : 'quiet'
  return text ? `button ${tone}` : `button ${tone} icon-only`
}

export const Tool = ({ icon, label, keys, text, isMain, isPressed, isDisabled, onPress }: ToolProps) => (
  <Tooltip relationship="label" withArrow content={keys ? `${label} (${keys})` : label}>
    <button type="button" className={looksOf(text, isMain)} aria-pressed={isPressed} aria-disabled={isDisabled}
      onClick={() => { if (!isDisabled) onPress() }}>
      {icon}{text}
    </button>
  </Tooltip>
)
