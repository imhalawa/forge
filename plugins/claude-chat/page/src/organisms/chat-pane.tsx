import { Button, Dropdown, Option, Textarea } from '@fluentui/react-components'
import { SendRegular, StopRegular } from '@fluentui/react-icons'
import type { Session } from '@imhalawa/forge-sdk/work/session'
import {
  ActionButtons, AttachButton, IconButton, type Press, PressButton, ProblemNotice, type Shell, Standing, useAttach,
  withCommandKey,
} from '@imhalawa/forge-web/ui'
import { type KeyboardEvent, type RefObject, useEffect, useRef } from 'react'

import { doingNow } from '@imhalawa/forge-sdk/work/session-chat'
import { chatKey } from '../domain/chat-keys'
import { shortPath } from '../domain/chat-thread'
import type { OpenChat } from '../hooks/use-chat'
import { useMention } from '../hooks/use-mention'
import { usePrompts } from '../hooks/use-prompts'
import { ChatPlace, NestButton } from '../molecules/chat-place'
import { Usage } from '../molecules/usage'
import { PlanList } from '../molecules/plan-list'
import { ChatThread } from './chat-thread'
import { PromptCard } from './prompt-card'

type Props = {
  shell: Shell
  sessions: Session[]
  everyone: Session[]
  session?: Session
  chat: OpenChat
  isBusy: boolean
  press: Press
  focus?: number
  onPick: (address: string) => void
  isOnAddress: boolean
}

const nameOf = ({ node, isGone }: Session): string => (isGone ? `${node.label} (inactive)` : node.label)

type FormProps = {
  shell: Shell
  session: Session
  chat: OpenChat
  field: RefObject<HTMLTextAreaElement | null>
  press: Press
}

const STOP_REPLY = { label: 'Stop this reply', command: 'interrupt-session' }

const MessageForm = ({ shell, session, chat, field, press }: FormProps) => {
  const send = () => void chat.send()
  const files = useAttach(chat.attached)
  const mention = useMention(shell, session.address, chat.draft, chat.write)
  const canSend = !chat.isSending && !files.isAttaching && chat.draft.trim() !== ''
  const sendWords = chat.isSending ? 'Sending' : 'Send'
  const sendOnKeys = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mention.take(event)) return
    const action = chatKey({
      key: event.key, metaKey: event.metaKey, ctrlKey: event.ctrlKey, shiftKey: event.shiftKey,
      isComposing: event.nativeEvent.isComposing,
    })
    if (!action) return
    event.preventDefault()
    if (action === 'send') {
      if (canSend) send()
      return
    }
    const box = event.currentTarget
    box.setRangeText('\n', box.selectionStart, box.selectionEnd, 'end')
    chat.write(box.value)
  }
  return (
    <form className="chat-form" onSubmit={event => event.preventDefault()}>
      <ProblemNotice problem={chat.problem} />
      {session.isGone && <span className="muted">Sending wakes this agent up</span>}
      {files.problem && <span className="bad">Not attached: {files.problem}</span>}
      {mention.offered.length > 0 && (
        <div className="mentions" role="listbox" aria-label="Suggestions">
          {mention.offered.map((file, index) => (
            <Button key={file} size="small" appearance="subtle" role="option" aria-selected={index === mention.current}
              onClick={() => mention.pick(file)}>{file}</Button>
          ))}
        </div>
      )}
      <div className="chat-send" {...files.drops}>
        <Textarea ref={field} className="chat-field" rows={1} aria-label="Your message"
          placeholder={`Message (${withCommandKey('Enter')} for a new line)`}
          value={chat.draft} onKeyDown={sendOnKeys} onChange={(_event, data) => chat.write(data.value)} />
        <AttachButton isBusy={files.isAttaching} onFiles={chosen => void files.attach(chosen)} />
        {session.standing === 'working' && (
          <IconButton icon={<StopRegular />} label={STOP_REPLY.label}
            onPress={() => press(STOP_REPLY, session.address)} />
        )}
        <Button appearance="primary" size="small" icon={<SendRegular />} disabledFocusable={!canSend} onClick={send}
          aria-label={sendWords} title={sendWords} />
      </div>
    </form>
  )
}

let focused = 0

const useAskedFocus = (field: RefObject<HTMLTextAreaElement | null>, focus = 0, address?: string) => {
  useEffect(() => {
    if (focus <= focused || !field.current) return
    focused = focus
    field.current.focus()
  }, [focus, address])
}

export const ChatPane = (props: Props) => {
  const { shell, focus, sessions, everyone, session, chat, isBusy, press, onPick, isOnAddress } = props
  const { Head } = shell
  const field = useRef<HTMLTextAreaElement>(null)
  const last = chat.items.at(-1)
  const isWorking = session?.standing === 'working'
  const plan = chat.items.findLast(item => item.plan)?.plan
  const lastSaid = chat.items.findLast(item => item.kind === 'you' || item.kind === 'agent')
  const doing = isWorking && !(last?.kind === 'tool' && !last.isDone) ? doingNow(chat.steps, lastSaid?.at) : undefined
  const isPlain = shell.useLayout() === 'page'

  const asking = usePrompts(shell, session?.address, session?.isSubAgent)

  useAskedFocus(field, focus, session?.address)

  if (!session) {
    return (
      <>
        <Head><div className="claude-chat claude-chat-title"><h2>Chat</h2></div></Head>
        <div className="chat-empty">
          <p className="muted">
            {isOnAddress ? 'No agent works in this folder.' : 'There is no agent to talk to yet.'}
          </p>
          <PressButton onPress={shell.startWork}>Start new work</PressButton>
        </div>
      </>
    )
  }

  const asker = session.isSubAgent ? 'Its agent' : 'You'
  return (
    <>
      <Head>
        <div className="claude-chat chat-head">
          <div className="chat-choice">
            <Dropdown className="chat-names" appearance="underline" aria-label="Chat with" value={nameOf(session)}
              selectedOptions={[session.address]} onOptionSelect={(_event, data) => onPick(data.optionValue ?? '')}>
              {sessions.map(one => <Option key={one.address} value={one.address}>{nameOf(one)}</Option>)}
            </Dropdown>
            <NestButton session={session} everyone={everyone} press={press} />
          </div>
          <div className="chat-facts">
            <Standing standing={asking.prompt ? 'needsYou' : session.standing}
              words={asking.prompt ? undefined : session.node.state} />
            <Usage session={session} />
            {session.folder && isPlain && (
              <span className="muted code-text cut chat-folder" title={session.folder}>
                {shortPath(session.folder)}
              </span>
            )}
            <ActionButtons actions={session.node.actions} address={session.address} isBusy={isBusy} press={press} />
          </div>
          <ChatPlace session={session} everyone={everyone} onPick={onPick} />
        </div>
      </Head>
      {plan && <PlanList steps={plan} />}
      <ChatThread key={session.address} chat={chat} isWorking={isWorking} doing={doing} asker={asker} />
      <ProblemNotice problem={asking.problem} />
      {asking.prompt && (
        <PromptCard key={asking.prompt.id} prompt={asking.prompt} waiting={asking.waiting} onAnswer={asking.answer} />
      )}
      {!asking.prompt && session.standing === 'needsYou' && (
        <p className="chat-form bad" role="status">
          The agent waits on you. Write to it below, or answer in its own terminal.
        </p>
      )}
      {session.isSubAgent
        ? <p className="chat-form muted">A sub-agent takes no messages. Write to the agent it is part of.</p>
        : <MessageForm shell={shell} session={session} chat={chat} field={field} press={press} />}
    </>
  )
}
