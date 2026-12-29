import { Button } from '@fluentui/react-components'
import type { ReactElement, ReactNode } from 'react'

type Props = {
  children: ReactNode
  icon?: ReactElement
  isMain?: boolean
  isDisabled?: boolean
  onPress: () => void
}

export const PressButton = ({ children, icon, isMain, isDisabled, onPress }: Props) => (
  <Button size="small" className="press" appearance={isMain ? 'primary' : 'secondary'} icon={icon}
    disabledFocusable={isDisabled} onClick={onPress}>
    {children}
  </Button>
)

type IconProps = { icon: ReactElement; label: string; onPress: () => void }

export const IconButton = ({ icon, label, onPress }: IconProps) => (
  <Button size="small" className="press" appearance="subtle" icon={icon} aria-label={label} title={label}
    onClick={onPress} />
)
