import { Dropdown, Option } from '@fluentui/react-components'
import { Standing, useChoice, type ViewProps } from '@imhalawa/forge-web/ui'
import { useEffect } from 'react'

import { Screen } from './organisms/screen'

const Terminal = ({ shell }: ViewProps) => {
  const { session, choices, pick, isRead } = useChoice(shell)
  const name = session?.node.label ?? ''
  shell.useSlim(isRead && !session)
  useEffect(() => shell.title(name), [shell, name])

  if (!session) return <p className="terminal terminal-ended muted">There is no agent to open yet.</p>
  return (
    <div className="terminal">
      <header className="terminal-head">
        <Dropdown className="terminal-names" appearance="underline" aria-label="Terminal of" value={name}
          selectedOptions={[session.address]} onOptionSelect={(_event, data) => pick(data.optionValue ?? '')}>
          {choices.map(one => <Option key={one.address} value={one.address}>{one.node.label}</Option>)}
        </Dropdown>
        <Standing standing={session.standing} words={session.node.state} />
      </header>
      <Screen key={session.address} shell={shell} address={session.address} />
    </div>
  )
}

export default Terminal
