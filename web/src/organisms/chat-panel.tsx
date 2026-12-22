import { Dropdown, Option } from '@fluentui/react-components'
import { CopyRegular } from '@fluentui/react-icons'
import { useEffect, useRef } from 'react'

import type { AppChat, LiveSession } from '../../../types'
import { ChatIcon, chatLabel } from '../atoms/chat-icon'
import { Empty } from '../atoms/empty'
import { Time } from '../atoms/time'
import { Tool } from '../atoms/tool'
import { nameOf } from '../library/chats'
import { useLive } from '../library/use-live'
import { Composer } from '../molecules/composer'
import { Message } from '../molecules/message'
import { Notice } from '../molecules/notice'

const NEAR_END = 80

const Conversation = ({ session }: { session: LiveSession }) => {
  const { value, problem, isBusy, act } = useLive<AppChat>('chat', { chat: session.id })
  const list = useRef<HTMLDivElement>(null)
  const isAtEnd = useRef(true)
  const amount = value ? value.messages.length + value.sending.length : 0
  const newest = value?.messages.at(-1)?.at
  useEffect(() => { if (isAtEnd.current) list.current?.scrollTo(0, list.current.scrollHeight) }, [amount, newest])
  if (!session.chat) return <Empty title="Restart this chat to use it here">It started with an older forge, which cannot show its answers in the browser.</Empty>
  return (
    <>
      <div
        ref={list} className="messages" role="log" aria-label="Messages" tabIndex={0}
        onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => { isAtEnd.current = scrollHeight - scrollTop - clientHeight < NEAR_END }}
      >
        {value && amount === 0 && <p className="muted">Messages from now on show here. Earlier ones stay in the terminal.</p>}
        {value?.messages.map((message, index) => <Message key={`${message.at}:${index}`} isYours={message.role === 'you'} text={message.text} at={message.at} status={message.isRefused ? 'refused' : undefined} />)}
        {value?.sending.map(message => <Message key={message.id} isYours text={message.text} status="sending" />)}
      </div>
      <Notice text={problem} />
      {session.chat.note && <Notice intent="warning" text={session.chat.state === 'waiting' ? `${session.chat.note} Answer it in the terminal.` : session.chat.note} />}
      <Composer chat={session.id} isBusy={isBusy} onSend={text => { isAtEnd.current = true; return act('chat-send', { chat: session.id, text }) }} />
    </>
  )
}

export const ChatPanel = ({ sessions, shown, onPick }: { sessions: LiveSession[]; shown: LiveSession; onPick?: (id: string) => void }) => (
  <section className="chat card" data-chat={shown.id} aria-label={`Chat ${nameOf(shown)}`}>
    <header className="bar">
      <ChatIcon chat={shown.chat} />
      {sessions.length > 1 && onPick
        ? <Dropdown size="small" aria-label="Chat" value={nameOf(shown)} selectedOptions={[shown.id]} onOptionSelect={(_event, data) => { if (data.optionValue) onPick(data.optionValue) }}>{sessions.map(session => <Option key={session.id} value={session.id}>{nameOf(session)}</Option>)}</Dropdown>
        : <h2 className="one-line" title={shown.cwd}>{nameOf(shown)}</h2>}
      <span className="push" />
      <span className="muted">{chatLabel(shown.chat)}</span>
      {shown.chat && shown.chat.state !== 'idle' && <Time at={shown.chat.since} />}
    </header>
    <Conversation key={shown.id} session={shown} />
  </section>
)

export const NoChat = ({ run }: { run: string }) => {
  const command = `claude "/forge ${run}"`
  return (
    <section className="chat card closed" aria-label="Chat">
      <h2>No chat works on {run}</h2>
      <div className="bar"><code>{command}</code><Tool icon={<CopyRegular />} label="Copy the command that starts one" onPress={() => { void navigator.clipboard.writeText(command) }} /></div>
    </section>
  )
}
