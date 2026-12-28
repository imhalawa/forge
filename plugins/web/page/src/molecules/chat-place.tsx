import { Dropdown, Option } from '@fluentui/react-components'

import { hostsFor } from '../domain/nesting'
import type { Session } from '../domain/session'
import type { Press } from '../hooks/use-actions'

type Props = {
  session: Session
  everyone: Session[]
  press: Press
  onPick: (address: string) => void
}

const NEST_COMMAND = 'nest-session'
const ALONE = 'No other agent'

export const ChatPlace = ({ session, everyone, press, onPick }: Props) => {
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

  const awake = hostsFor(session, everyone)
  const hosts = above && !awake.includes(above) ? [above, ...awake] : awake
  if (hosts.length === 0) return null

  const move = (partOf = '') => {
    if (partOf === (session.partOf ?? '')) return
    press({ label: 'Part of', request: NEST_COMMAND, input: partOf ? { partOf } : {} }, session.address)
  }
  return (
    <div className="chat-place">
      <span className="muted" id="part-of">Part of</span>
      <Dropdown className="chat-names" size="small" aria-labelledby="part-of" value={above?.node.label ?? ALONE}
        selectedOptions={[above?.address ?? '']} onOptionSelect={(_event, data) => move(data.optionValue)}>
        <Option value="">{ALONE}</Option>
        {hosts.map(({ address, node }) => <Option key={address} value={address}>{node.label}</Option>)}
      </Dropdown>
    </div>
  )
}
