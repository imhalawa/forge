import { ProblemNotice, type ViewProps } from '@imhalawa/forge-web/ui'

import type { Chat } from './domain/chat'
import { useChoice } from './hooks/use-choice'
import { StepRows } from './molecules/step-rows'

const Steps = ({ shell }: ViewProps) => {
  const { session } = useChoice(shell)
  const chat = shell.useAsk<Chat | null>(session ? 'read-session-chat' : undefined, session?.address)

  return (
    <div className="claude">
      <ProblemNotice problem={chat.problem} />
      <StepRows chat={session} steps={chat.value?.steps ?? []} />
    </div>
  )
}

export default Steps
