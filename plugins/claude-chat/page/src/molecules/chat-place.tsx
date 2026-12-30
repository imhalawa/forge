import {
  Button, Menu, MenuGroup, MenuGroupHeader, MenuItemRadio, MenuList, MenuPopover, MenuTrigger,
} from '@fluentui/react-components'
import { OrganizationRegular } from '@fluentui/react-icons'
import type { Session } from '@imhalawa/forge-sdk/work/session'
import type { Press } from '@imhalawa/forge-web/ui'

import { hostsFor } from '@imhalawa/forge-sdk/work/nesting'

type Props = {
  session: Session
  everyone: Session[]
  press: Press
}

const NEST_COMMAND = 'nest-session'
const ALONE = 'No other agent'
const NEST_WORDS = 'Make this agent part of another'
type Place = { session: Session; everyone: Session[]; onPick: (address: string) => void }

const moveTo = ({ session, press }: Props, partOf = '') => {
  if (partOf === (session.partOf ?? '')) return
  press({ label: 'Part of', command: NEST_COMMAND, input: partOf ? { partOf } : {} }, session.address)
}

export const NestButton = (props: Props) => {
  const { session, everyone } = props
  const above = everyone.find(({ address }) => address === session.partOf)
  const awake = session.isSubAgent ? [] : hostsFor(session, everyone)
  const hosts = above && !awake.includes(above) && !session.isSubAgent ? [above, ...awake] : awake
  if (hosts.length === 0) return null
  return (
    <Menu checkedValues={{ host: [above?.address ?? ''] }}>
      <MenuTrigger disableButtonEnhancement>
        <Button appearance="subtle" size="small" className="press" icon={<OrganizationRegular />}
          aria-label={NEST_WORDS} title={NEST_WORDS} />
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          <MenuGroup>
            <MenuGroupHeader>Make this agent part of</MenuGroupHeader>
            {[{ address: '', node: { label: ALONE } }, ...hosts].map(({ address, node }) => (
              <MenuItemRadio key={address} name="host" value={address} onClick={() => moveTo(props, address)}>
                {node.label}
              </MenuItemRadio>
            ))}
          </MenuGroup>
        </MenuList>
      </MenuPopover>
    </Menu>
  )
}

export const ChatPlace = ({ session, everyone, onPick }: Place) => {
  const above = everyone.find(({ address }) => address === session.partOf)
  if (!above && !session.isSubAgent) return null
  return (
    <div className="chat-place">
      <span className="muted">Part of</span>
      <Button appearance="transparent" size="small" className="press"
        onClick={() => above && onPick(above.address)}>
        <span className="cut">{above?.node.label ?? 'An agent that stopped'}</span>
      </Button>
    </div>
  )
}
