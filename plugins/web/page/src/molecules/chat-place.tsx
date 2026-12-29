import { Dropdown, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger, Option } from '@fluentui/react-components'
import { OrganizationRegular } from '@fluentui/react-icons'

import { hostsFor } from '../domain/nesting'
import type { Session } from '../domain/session'
import type { Press } from '../hooks/use-actions'

type Props = {
  session: Session
  everyone: Session[]
  press: Press
}

const NEST_COMMAND = 'nest-session'
const ALONE = 'No other agent'
const NEST_WORDS = 'Make this agent part of another'

const moveTo = ({ session, press }: Props, partOf = '') => {
  if (partOf === (session.partOf ?? '')) return
  press({ label: 'Part of', request: NEST_COMMAND, input: partOf ? { partOf } : {} }, session.address)
}

// An agent that stands alone needs no row of its own, only a way to put it under another.
export const NestButton = (props: Props) => {
  const { session, everyone } = props
  const isNested = everyone.some(({ address }) => address === session.partOf)
  const hosts = session.isSubAgent || isNested ? [] : hostsFor(session, everyone)
  if (hosts.length === 0) return null
  return (
    <Menu>
      <MenuTrigger disableButtonEnhancement>
        <button type="button" className="icon-button" aria-label={NEST_WORDS} title={NEST_WORDS}>
          <OrganizationRegular fontSize={16} />
        </button>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          {hosts.map(({ address, node }) => (
            <MenuItem key={address} onClick={() => moveTo(props, address)}>{node.label}</MenuItem>
          ))}
        </MenuList>
      </MenuPopover>
    </Menu>
  )
}

export const ChatPlace = (props: Props & { onPick: (address: string) => void }) => {
  const { session, everyone, onPick } = props
  const above = everyone.find(({ address }) => address === session.partOf)
  if (session.isSubAgent) {
    return (
      <div className="chat-place">
        <span className="muted">Part of</span>
        <button type="button" className="tool-button" onClick={() => above && onPick(above.address)}>
          <span className="cut">{above?.node.label ?? 'An agent that stopped'}</span>
        </button>
      </div>
    )
  }

  if (!above) return null
  const awake = hostsFor(session, everyone)
  const hosts = awake.includes(above) ? awake : [above, ...awake]
  return (
    <div className="chat-place">
      <span className="muted" id="part-of">Part of</span>
      <Dropdown className="chat-names" size="small" aria-labelledby="part-of" value={above.node.label}
        selectedOptions={[above.address]} onOptionSelect={(_event, data) => moveTo(props, data.optionValue)}>
        <Option value="">{ALONE}</Option>
        {hosts.map(({ address, node }) => <Option key={address} value={address}>{node.label}</Option>)}
      </Dropdown>
    </div>
  )
}
