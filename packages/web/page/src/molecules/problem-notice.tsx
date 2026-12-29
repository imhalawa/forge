import { Link, MessageBar, MessageBarBody } from '@fluentui/react-components'

import { type Failure, NOT_RUNNING } from '../core-client/core-client'

export const ProblemNotice = ({ problem }: { problem?: Failure }) => {
  if (!problem || problem === NOT_RUNNING) return null
  return (
    <MessageBar intent="error" layout="multiline">
      <MessageBarBody className="lines-kept">
        {problem.message}
        {problem.fix && <span className="fix">What to do: {problem.fix}</span>}
        {problem.url && <Link className="fix" href={problem.url} target="_blank" rel="noreferrer">{problem.url}</Link>}
      </MessageBarBody>
    </MessageBar>
  )
}
