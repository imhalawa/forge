import {
  ActionButtons, type AddedNeed, Confirm, ProblemNotice, useShellActions, type ViewProps,
} from '@imhalawa/forge-web/ui'
import { useEffect } from 'react'

import { NeedsRows } from './molecules/needs-rows'

const hrefOf = ({ address, href, actions = [] }: AddedNeed): string | undefined => {
  const isOpened = actions.some(action => 'open' in action && action.open === address)
  return href ?? (isOpened ? undefined : `#/open/${encodeURIComponent(address)}`)
}

const NeedsYou = ({ shell }: ViewProps) => {
  const { rows, isRead, problem } = shell.useNeedsYou()
  const { press, isBusy, failure, question, close } = useShellActions()

  useEffect(() => {
    if (isRead) shell.title(`Needs your action (${rows.length})`)
  })

  const drawn = rows.map((need, index) => ({
    key: need.key,
    title: need.title,
    why: need.why,
    href: hrefOf(need),
    action: <ActionButtons actions={need.actions} address={need.address} isMain={index === 0} isBusy={isBusy}
      press={press} />,
  }))

  return (
    <>
      <ProblemNotice problem={problem} />
      <ProblemNotice problem={failure} />
      {drawn.length > 0 && <NeedsRows rows={drawn} />}
      {isRead && !problem && drawn.length === 0 && <p className="row muted">Nothing waits for you.</p>}
      <Confirm question={question} onClose={close} />
    </>
  )
}

export default NeedsYou
