import { Dropdown, Option } from '@fluentui/react-components'
import { DismissRegular } from '@fluentui/react-icons'
import { type KeyboardEvent, useEffect, useRef } from 'react'

import { IconButton, PressButton } from '../atoms/press-button'
import { Standing } from '../atoms/standing'
import { Words } from '../atoms/words'
import { clockOrDay } from '../domain/chat'
import type { Session } from '../domain/session'
import type { Press } from '../hooks/use-actions'
import type { OpenChat } from '../hooks/use-chat'
import { ActionButtons } from '../molecules/action-buttons'
import { ProblemNotice } from '../molecules/problem-notice'

type Props = {
  sessions: Session[]
  session?: Session
  chat: OpenChat
  isBusy: boolean
  press: Press
  asked: number
  onPick: (address: string) => void
  onStart: () => void
  onClose: () => void
}

const nameOf = ({ node, isGone }: Session): string => (isGone ? `${node.label} (stopped)` : node.label)

const Message = ({ who, at, text }: { who: string; at?: string; text: string }) => (
  <li className="message" data-from={who}>
    <span className="muted message-head"><span>{who}</span><span>{clockOrDay(at)}</span></span>
    <p className="lines-kept"><Words text={text} /></p>
  </li>
)

export const ChatPane = ({ asked, sessions, session, chat, isBusy, press, onPick, onStart, onClose }: Props) => {
  const field = useRef<HTMLTextAreaElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const amount = chat.messages.length + chat.waiting.length
  useEffect(() => {
    list.current?.scrollTo(0, list.current.scrollHeight)
  }, [session?.address, amount])

  useEffect(() => {
    if (asked > 0) field.current?.focus()
  }, [asked])

  const sendOnKeys = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void chat.send()
  }
  const close = <IconButton icon={<DismissRegular fontSize={16} />} label="Close the chat" onPress={onClose} />

  if (!session) {
    return (
      <aside className="chat" aria-label="Chat">
        <header className="panel-head"><h2>Chat</h2><span className="chat-close">{close}</span></header>
        <div className="chat-empty">
          <p className="muted">There is no agent to talk to yet.</p>
          <PressButton onPress={onStart}>Start an agent</PressButton>
        </div>
      </aside>
    )
  }

  return (
    <aside className="chat" aria-label="Chat">
      <header className="chat-head">
        <div className="chat-choice">
          <Dropdown className="chat-names" aria-label="Chat with" value={nameOf(session)}
            selectedOptions={[session.address]} onOptionSelect={(_event, data) => onPick(data.optionValue ?? '')}>
            {sessions.map(one => <Option key={one.address} value={one.address}>{nameOf(one)}</Option>)}
          </Dropdown>
          <span className="chat-close">{close}</span>
        </div>
        <div className="chat-facts">
          <Standing standing={session.standing} words={session.node.state} />
          <ActionButtons actions={session.node.actions} address={session.address} isBusy={isBusy} press={press} />
        </div>
        {session.folder && <p className="muted code-text wrap">{session.folder}</p>}
      </header>
      <ul className="messages" ref={list} tabIndex={0} aria-label="Messages">
        {chat.messages.map(({ from, text, at }, index) => (
          <Message key={index} who={from === 'you' ? 'You' : 'Agent'} at={at} text={text} />
        ))}
        {chat.isRead && amount === 0 && <li className="muted">No messages yet.</li>}
        {chat.waiting.map(({ id, text }) => (
          <li key={`waiting-${id}`} className="message" data-from="You">
            <span className="muted">You, not read by the agent yet</span>
            <p className="lines-kept">{text}</p>
          </li>
        ))}
      </ul>
      <form className="chat-form" onSubmit={event => event.preventDefault()}>
        <ProblemNotice problem={chat.problem} />
        <label htmlFor="message">Your message</label>
        <textarea id="message" ref={field} className="field" rows={3} value={chat.draft} onKeyDown={sendOnKeys}
          onChange={event => chat.write(event.target.value)} />
        <div className="chat-send">
          {session.isGone && <span className="muted">Sending wakes this agent up</span>}
          <PressButton isMain isDisabled={chat.isSending || !chat.draft.trim()} onPress={() => void chat.send()}>
            {chat.isSending ? 'Sending' : 'Send'}
          </PressButton>
        </div>
      </form>
    </aside>
  )
}
