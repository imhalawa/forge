import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  icon?: ReactNode
  isMain?: boolean
  isDisabled?: boolean
  onPress: () => void
}

export const PressButton = ({ children, icon, isMain, isDisabled, onPress }: Props) => (
  <button type="button" className={isMain ? 'button main' : 'button'} aria-disabled={isDisabled}
    onClick={() => { if (!isDisabled) onPress() }}>
    {icon}{children}
  </button>
)

type IconProps = { icon: ReactNode; label: string; onPress: () => void }

export const IconButton = ({ icon, label, onPress }: IconProps) => (
  <button type="button" className="icon-button" aria-label={label} title={label} onClick={onPress}>{icon}</button>
)
