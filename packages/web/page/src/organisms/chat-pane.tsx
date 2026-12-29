import { Dropdown, Option, Textarea } from '@fluentui/react-components'
import { DismissRegular } from '@fluentui/react-icons'
import { type KeyboardEvent, type ReactNode, type RefObject, useEffect, useRef } from 'react'

import { Markdown } from '../atoms/markdown'
import { IconButton, PressButton } from '../atoms/press-button'
import { Standing, StandingIcon } from '../atoms/standing'
import { Words } from '../atoms/words'
import { clockOrDay, doingNow } from '../domain/chat'
import { chatKey, withCommandKey } from '../domain/keys'
import type { Session } from '../domain/session'
import type { Press } from '../hooks/use-actions'
import type { OpenChat } from '../hooks/use-chat'
import { ActionButtons } from '../molecules/action-buttons'
import { ChatPlace, NestButton } from '../molecules/chat-place'
import { ProblemNotice } from '../molecules/problem-notice'

type Props = {
  sessions: Session[]
  everyone: Session[]
  session?: Session
  chat: OpenChat
  isBusy: boolean
  press: Press
  asked: number
  onPick: (address: string) => void
  onStart: () => void
  isReviewing: boolean
  onClose?: () => void
  tabs?: ReactNode
}

const shortFolder = (folder: string): string => folder.split('/').filter(Boolean).slice(-2).join('/')

const nameOf = ({ node, isGone }: Session): string => (isGone ? `${node.label} (stopped)` : node.label)

type MessageProps = { who: string; at?: string; text: string; isSameTurn: boolean }

const Message = ({ who, at, text, isSameTurn }: MessageProps) => (
  <li className="message" data-from={who} data-same-turn={isSameTurn}>
    <span className={isSameTurn ? 'sr-only' : 'muted message-head'}>
      <span>{who} </span><span>{clockOrDay(at)}</span>
    </span>
    {who === 'You' ? <p className="lines-kept"><Words text={text} /></p> : <Markdown text={text} />}
  </li>
)

type FormProps = { session: Session; chat: OpenChat; field: RefObject<HTMLTextAreaElement | null>; onSend: () => void }

const MessageForm = ({ session, chat, field, onSend }: FormProps) => {
  const send = () => {
    onSend()
    void chat.send()
  }
  const canSend = !chat.isSending && chat.draft.trim() !== ''
  const sendOnKeys = (event: KeyboardEvent<HTMLTextAreaElement>) => {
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
      <div className="chat-send">
        <Textarea ref={field} className="chat-field" rows={1} aria-label="Your message"
          placeholder={`Message (${withCommandKey('Enter')} for a new line)`}
          value={chat.draft} onKeyDown={sendOnKeys} onChange={(_event, data) => chat.write(data.value)} />
        <PressButton isMain isDisabled={!canSend} onPress={send}>
          {chat.isSending ? 'Sending' : 'Send'}
        </PressButton>
      </div>
    </form>
  )
}

const NEAR_END = 48

export const ChatPane = (props: Props) => {
  const { asked, sessions, everyone, session, chat, isBusy, press, onPick, onStart, onClose, isReviewing, tabs } = props
  const field = useRef<HTMLTextAreaElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const isFollowing = useRef(true)
  const last = chat.messages.at(-1)
  const doing = session?.standing === 'working' ? doingNow(chat.steps, last?.at) : undefined
  const follow = () => {
    isFollowing.current = true
  }
  const noteScroll = () => {
    const shown = list.current
    if (shown) isFollowing.current = shown.scrollHeight - shown.scrollTop - shown.clientHeight < NEAR_END
  }
  useEffect(follow, [session?.address])
  const toEnd = () => {
    if (isFollowing.current) list.current?.scrollTo(0, list.current.scrollHeight)
  }
  useEffect(toEnd, [session?.address, last?.at, last?.text, chat.waiting.length, doing])
  useEffect(() => {
    if (!list.current) return undefined
    const sizes = new ResizeObserver(toEnd)
    sizes.observe(list.current)
    return () => sizes.disconnect()
  }, [session?.address])

  useEffect(() => {
    if (asked > 0) field.current?.focus()
  }, [asked])

  const close = onClose
    && <IconButton icon={<DismissRegular fontSize={16} />} label="Close the chat" onPress={onClose} />

  if (!session) {
    return (
      <aside className="chat" aria-label="Chat">
        {tabs}
        <header className="panel-head"><h2>Chat</h2><span className="chat-close">{close}</span></header>
        <div className="chat-empty">
          <p className="muted">
            {isReviewing ? 'No agent works in this folder.' : 'There is no agent to talk to yet.'}
          </p>
          <PressButton onPress={onStart}>Start new work</PressButton>
        </div>
      </aside>
    )
  }

  const asker = session.isSubAgent ? 'Its agent' : 'You'
  return (
    <aside className="chat" aria-label="Chat">
      {tabs}
      <header className="chat-head">
        <div className="chat-choice">
          <Dropdown className="chat-names" appearance="underline" aria-label="Chat with" value={nameOf(session)}
            selectedOptions={[session.address]} onOptionSelect={(_event, data) => onPick(data.optionValue ?? '')}>
            {sessions.map(one => <Option key={one.address} value={one.address}>{nameOf(one)}</Option>)}
          </Dropdown>
          <NestButton session={session} everyone={everyone} press={press} />
          <span className="chat-close">{close}</span>
        </div>
        <div className="chat-facts">
          <Standing standing={session.standing} words={session.node.state} />
          {session.folder && (
            <span className="muted code-text cut chat-folder" title={session.folder}>
              {shortFolder(session.folder)}
            </span>
          )}
          <ActionButtons actions={session.node.actions} address={session.address} isBusy={isBusy} press={press} />
        </div>
        <ChatPlace session={session} everyone={everyone} onPick={onPick} />
      </header>
      <ul className="messages" ref={list} tabIndex={0} aria-label="Messages" onScroll={noteScroll}>
        {chat.messages.map(({ from, text, at }, index) => {
          const before = chat.messages[index - 1]
          const isSameTurn = before?.from === from && clockOrDay(before.at) === clockOrDay(at)
          const who = from === 'you' ? asker : 'Agent'
          return <Message key={index} who={who} at={at} text={text} isSameTurn={isSameTurn} />
        })}
        {chat.isRead && !last && chat.waiting.length === 0 && <li className="muted">No messages yet.</li>}
        {chat.waiting.map(({ id, text }) => (
          <li key={`waiting-${id}`} className="message" data-from="You">
            <span className="muted">You, not read by the agent yet</span>
            <p className="lines-kept">{text}</p>
          </li>
        ))}
        {doing !== undefined && (
          <li className="doing">
            <StandingIcon standing="working" /><span className="cut" title={doing}>{doing}</span>
          </li>
        )}
      </ul>
      {session.isSubAgent
        ? <p className="chat-form muted">A sub-agent takes no messages. Write to the agent it is part of.</p>
        : <MessageForm session={session} chat={chat} field={field} onSend={follow} />}
    </aside>
  )
}
