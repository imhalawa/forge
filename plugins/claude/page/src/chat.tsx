import { Confirm, ProblemNotice, useShellActions, type ViewProps } from '@imhalawa/forge-web/ui'
import { useEffect } from 'react'

import { drafts, useChat } from './hooks/use-chat'
import { useChoice } from './hooks/use-choice'
import { ChatPane } from './organisms/chat-pane'

const Chat = ({ shell }: ViewProps) => {
  const choice = useChoice(shell)
  const { session } = choice
  const chat = useChat(shell, session?.address, session?.isSubAgent)
  const { press, isBusy, failure, question, close } = useShellActions()
  const name = session?.node.label ?? ''
  shell.useSlim(choice.isRead && !session)
  useEffect(() => shell.title(name), [shell, name])
  useEffect(() => shell.unsaved(drafts.hasUnsent), [shell])

  return (
    <div className="claude claude-chat">
      <ProblemNotice problem={failure} />
      <ChatPane shell={shell} chat={chat} sessions={choice.choices} everyone={choice.everyone} session={session}
        isBusy={isBusy} press={press} onPick={choice.pick} isOnAddress={choice.isOnAddress} focus={choice.focus} />
      <Confirm question={question} onClose={close} />
    </div>
  )
}

export default Chat
