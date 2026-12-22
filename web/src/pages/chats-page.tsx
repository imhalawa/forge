import { ArrowLeftRegular } from '@fluentui/react-icons'

import type { AppOverview } from '../../../types'
import { ChatIcon, chatLabel } from '../atoms/chat-icon'
import { Empty } from '../atoms/empty'
import { Time } from '../atoms/time'
import { Tool } from '../atoms/tool'
import { inOrder, nameOf } from '../library/chats'
import { ListRow } from '../molecules/list-row'
import { ChatPanel } from '../organisms/chat-panel'
import { Columns } from './columns'

export const ChatsPage = ({ name, overview }: { name?: string; overview: AppOverview }) => {
  const sessions = inOrder(overview.sessions)
  const shown = name ? sessions.find(session => session.id === name) : sessions[0]
  if (sessions.length === 0) return <Empty title="No chat is open">Open Claude Code in a folder with forge, then it shows here.</Empty>
  return (
    <Columns
      label="Chats" isChosen={name !== undefined}
      list={sessions.map(session => (
        <ListRow
          key={session.id} href={`#/chats/${encodeURIComponent(session.id)}`} isShown={session === shown} title={nameOf(session)}
          icon={<ChatIcon chat={session.chat} />} detail={(session.chat?.state === 'waiting' && session.chat.note) || session.chat?.last || chatLabel(session.chat)}
        >{session.chat && <Time at={session.chat.since} />}</ListRow>
      ))}
    >
      {name && <div className="back"><Tool icon={<ArrowLeftRegular />} label="All chats" text="Chats" onPress={() => { location.hash = '#/chats' }} /></div>}
      {shown ? <ChatPanel sessions={[shown]} shown={shown} /> : <Empty title="This chat is closed">Pick another one from the list.</Empty>}
    </Columns>
  )
}
