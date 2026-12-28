import { EyeRegular } from '@fluentui/react-icons'

import { iconOf } from '../atoms/node-icon'
import { PressButton } from '../atoms/press-button'
import { REVIEW_QUERY } from '../domain/plugin-needs'
import type { NodeAction } from '../domain/tree-node'
import type { Press } from '../hooks/use-actions'

type Props = {
  actions?: NodeAction[]
  address: string
  isMain?: boolean
  isBusy: boolean
  press: Press
}

export const ActionButtons = ({ actions = [], address, isMain, isBusy, press }: Props) => (
  <span className="buttons">
    {actions.map((action, index) => {
      const Icon = action.request === REVIEW_QUERY ? EyeRegular : iconOf(action.icon)
      return (
        <PressButton key={index} icon={Icon && <Icon fontSize={16} aria-hidden="true" />}
          isMain={isMain && index === 0} isDisabled={isBusy}
          onPress={() => press(action, action.address ?? address)}>
          {action.label}
        </PressButton>
      )
    })}
  </span>
)
