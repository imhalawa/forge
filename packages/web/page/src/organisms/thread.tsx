import { List, ListItem, Textarea } from '@fluentui/react-components'
import {
  ArrowReplyRegular, BotRegular, CheckmarkCircleRegular, DismissRegular, PersonRegular,
} from '@fluentui/react-icons'
import { useState, useSyncExternalStore } from 'react'

import { Markdown } from '../atoms/markdown'
import { Tool } from '../atoms/tool'
import { withAdded } from '../domain/attachments'
import { replyTexts } from '../domain/kept-texts'
import type { Reply, ReviewComment } from '../domain/review'
import { useAttach } from '../hooks/use-attach'
import { useNewest } from '../hooks/use-newest'
import { AttachButton } from '../molecules/attach-button'

type Props = {
  comment: ReviewComment
  onReply: (text: string) => Promise<boolean>
  onResolve: () => void
}

const SPEAKERS = {
  you: { Icon: PersonRegular, name: 'You' },
  agent: { Icon: BotRegular, name: 'Agent' },
} as const

const Said = ({ reply }: { reply: Reply }) => {
  const { Icon, name } = SPEAKERS[reply.from]
  return (
    <ListItem className="reply">
      <span className="reply-who">
        <Icon fontSize={16} aria-hidden="true" />
        <strong>{name}</strong>
      </span>
      <Markdown text={reply.text} />
    </ListItem>
  )
}

export const Thread = ({ comment, onReply, onResolve }: Props) => {
  const { id } = comment
  const text = useSyncExternalStore(replyTexts.subscribe, () => replyTexts.of(id))
  const [isReopening, setIsReopening] = useState(false)
  const isResolved = comment.state === 'resolved'
  const list = useNewest(isResolved ? 0 : comment.replies?.length ?? 0)
  const cancel = () => {
    replyTexts.keep(id, '')
    setIsReopening(false)
  }
  const files = useAttach(markdown => replyTexts.keep(id, withAdded(replyTexts.of(id), markdown)))
  const send = () => replyTexts.once(id, async () => {
    if (files.isAttaching) return
    const sent = text.trim()
    if (!sent || !(await onReply(sent))) return
    replyTexts.sent(id, sent)
    setIsReopening(false)
  })
  return (
    <>
      {comment.replies && !isResolved && (
        <List ref={list} className="replies" tabIndex={0} aria-label="Replies">
          {comment.replies.map(reply => <Said key={reply.id} reply={reply} />)}
        </List>
      )}
      {(!isResolved || isReopening) && (
        <Textarea {...files.drops} autoFocus={isReopening} value={text} rows={1} resize="vertical"
          aria-label="Reply in this thread"
          placeholder="Reply, then press Enter" onChange={(_event, data) => replyTexts.keep(id, data.value)}
          onKeyDown={event => {
            if (event.key === 'Escape' && !text.trim()) cancel()
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            void send()
          }} />
      )}
      {files.problem && <p className="note">Not attached: {files.problem}</p>}
      <div className="thread-foot">
        {(!isResolved || isReopening) && (
          <AttachButton isBusy={files.isAttaching} onFiles={chosen => void files.attach(chosen)} />
        )}
        {(isReopening || text !== '') && (
          <Tool icon={<DismissRegular />} label="Cancel the reply" text="Cancel" onPress={cancel} />
        )}
        {isResolved
          ? !isReopening && <Tool icon={<ArrowReplyRegular />} label="Reply and reopen the thread" text="Reply"
              onPress={() => setIsReopening(true)} />
          : <Tool icon={<CheckmarkCircleRegular />} label="Resolve the thread" text="Resolve" onPress={onResolve} />}
      </div>
    </>
  )
}
