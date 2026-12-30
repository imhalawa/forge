import { Dropdown, Option } from '@fluentui/react-components'
import { ProblemNotice, Standing, useChoice, type ViewProps } from '@imhalawa/forge-web/ui'
import type { Session } from '@imhalawa/forge-sdk/work/session'
import { useEffect, useState } from 'react'

import { Screen } from './organisms/screen'

const NONE_OPENS = 'No agent to open here. An agent in your own terminal stays there.'
const ELSEWHERE = 'This agent runs in your own terminal. Talk to it there, or pick another.'

const ancestorsOf = (session: Session | undefined, everyone: Session[]): Session[] => {
  const found: Session[] = []
  let above = session?.partOf
  while (above) {
    const parent = everyone.find(one => one.address === above)
    if (!parent || found.includes(parent)) break
    found.push(parent)
    above = parent.partOf
  }
  return found
}

const Terminal = ({ shell }: ViewProps) => {
  const { session, choices, everyone, picked, pick, isRead } = useChoice(shell)
  const asked = shell.useAsk<{ addresses: string[] }>('list-sessions-elsewhere')
  const reviewing = shell.useAsk<{ addresses: string[] }>('list-review-sessions')
  const elsewhere = new Set(asked.value?.addresses)
  const reviewers = new Set(reviewing.value?.addresses)
  const isOffered = (address: string) => address === picked || (!elsewhere.has(address) && !reviewers.has(address))
  const offered = choices.filter(one => isOffered(one.address))
  const main = offered.find(one => one.address === picked) ?? offered.find(one => one.address === session?.address)
    ?? offered.find(one => !one.isGone)
  const [opened, setOpened] = useState<string>()
  const parents = ancestorsOf(main, everyone)
  const shown = parents.find(one => one.address === opened) ?? main
  const options = [...offered, ...parents.filter(parent => !offered.includes(parent))]
  const labelOf = (one: Session) => parents.includes(one) ? `Parent: ${one.node.label}` : one.node.label
  const choose = (address: string) => {
    const isParent = parents.some(parent => parent.address === address)
    setOpened(isParent ? address : undefined)
    if (!isParent) pick(address)
  }
  const name = shown ? labelOf(shown) : ''
  shell.useSlim(isRead && !session)
  useEffect(() => shell.title(name), [shell, name])

  if (asked.problem) return <ProblemNotice problem={asked.problem} />
  if (!asked.value || !isRead || !(reviewing.value || reviewing.problem)) return null
  if (!shown) return <p className="terminal terminal-ended muted">{NONE_OPENS}</p>
  return (
    <div className="terminal">
      <header className="terminal-head">
        <Dropdown className="terminal-names" appearance="underline" aria-label="Terminal of" value={name}
          selectedOptions={[shown.address]} onOptionSelect={(_event, data) => choose(data.optionValue ?? '')}>
          {options.map(one => <Option key={one.address} value={one.address}
            text={labelOf(one)}>{labelOf(one)}</Option>)}
        </Dropdown>
        <Standing standing={shown.standing} words={shown.node.state} />
      </header>
      {elsewhere.has(shown.address)
        ? <p className="terminal-ended muted">{ELSEWHERE}</p>
        : <Screen key={shown.address} shell={shell} address={shown.address} />}
    </div>
  )
}

export default Terminal
