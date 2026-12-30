import { Dropdown, Option } from '@fluentui/react-components'
import { ProblemNotice, Standing, useChoice, type ViewProps } from '@imhalawa/forge-web/ui'
import { useEffect } from 'react'

import { Screen } from './organisms/screen'

const NONE_OPENS = 'No background agent to open. Start one with claude --bg.'
const ELSEWHERE = 'This agent has no background terminal. Open it where you started it, or pick another.'

const Terminal = ({ shell }: ViewProps) => {
  const { session, choices, picked, pick, isRead } = useChoice(shell)
  const asked = shell.useAsk<{ addresses: string[] }>('list-terminal-sessions')
  const reviewing = shell.useAsk<{ addresses: string[] }>('list-review-sessions')
  const openable = new Set(asked.value?.addresses)
  const reviewers = new Set(reviewing.value?.addresses)
  const isOffered = (address: string) => address === picked || (openable.has(address) && !reviewers.has(address))
  const options = choices.filter(one => isOffered(one.address))
  const shown = options.find(one => one.address === session?.address) ?? options[0]
  const name = shown?.node.label ?? ''
  shell.useSlim(isRead && !session)
  useEffect(() => shell.title(name), [shell, name])

  if (asked.problem) return <ProblemNotice problem={asked.problem} />
  if (!asked.value || !isRead || !(reviewing.value || reviewing.problem)) return null
  if (!shown) return <p className="terminal terminal-ended muted">{NONE_OPENS}</p>
  return (
    <div className="terminal">
      <header className="terminal-head">
        <Dropdown className="terminal-names" appearance="underline" aria-label="Terminal of" value={name}
          selectedOptions={[shown.address]} onOptionSelect={(_event, data) => pick(data.optionValue ?? '')}>
          {options.map(one => <Option key={one.address} value={one.address}>{one.node.label}</Option>)}
        </Dropdown>
        <Standing standing={shown.standing} words={shown.node.state} />
      </header>
      {openable.has(shown.address)
        ? <Screen key={shown.address} shell={shell} address={shown.address} />
        : <p className="terminal-ended muted">{ELSEWHERE}</p>}
    </div>
  )
}

export default Terminal
