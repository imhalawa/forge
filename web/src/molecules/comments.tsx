import { Textarea } from '@fluentui/react-components'
import { CheckmarkRegular, CommentRegular, DeleteRegular, DismissRegular, EditRegular, HistoryRegular, SendRegular } from '@fluentui/react-icons'
import { useEffect, useRef, useState } from 'react'

import type { WebComment } from '../../../types'
import type { Place } from '../library/selection'
import { Tool } from '../atoms/tool'

export type Writing = Place & { id?: string; text: string }

const linesOf = ({ side, start, end }: Pick<Place, 'side' | 'start' | 'end'>) =>
  `${side === 'old' ? 'Removed line' : 'Line'}${start === end ? ` ${start}` : `s ${start} to ${end}`}`

export const CommentBox = ({ writing, onType, onSave, onCancel }: { writing: Writing; onType: (text: string) => void; onSave: (text: string, isLast: boolean) => void; onCancel: () => void }) => {
  const [text, setText] = useState(writing.text)
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    field.current?.focus({ preventScroll: true })
    field.current?.closest('.comment')?.scrollIntoView({ block: 'nearest' })
  }, [])
  const save = (isLast: boolean) => { if (text.trim()) onSave(text.trim(), isLast) }
  return (
    <div className="comment writing">
      <div className="comment-head">
        <EditRegular fontSize={16} /><strong>{linesOf(writing)}</strong>
        <span className="push" />
        <Tool icon={<DismissRegular />} label="Cancel" onPress={onCancel} />
        <Tool icon={<CheckmarkRegular />} label="Save the comment" keys="Enter, with Ctrl or ⌘ to send every comment" isMain isDisabled={!text.trim()} onPress={() => save(false)} />
      </div>
      {writing.selected && <code className="quote">{writing.selected}</code>}
      <Textarea
        textarea={{ ref: field }} value={text} rows={2} resize="vertical" aria-label={`Comment on ${linesOf(writing).toLowerCase()}`} placeholder="What should change, or what do you want to know?"
        onChange={(_event, data) => { setText(data.value); onType(data.value) }}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); save(event.metaKey || event.ctrlKey) }
          if (event.key === 'Escape' && !text.trim()) onCancel()
        }}
      />
    </div>
  )
}

export const SentComment = ({ comment, onHide }: { comment: WebComment; onHide: () => void }) => (
  <div className="comment sent">
    <div className="comment-head">
      <SendRegular fontSize={16} /><strong>{linesOf(comment)}</strong><span className="muted">Sent</span><span className="push" />
      <Tool icon={<DismissRegular />} label="Hide the sent comment" onPress={onHide} />
    </div>
    <code className="quote">{comment.selected ?? comment.code}</code>
    <p>{comment.text}</p>
  </div>
)

export const Comment = ({ comment, onEdit, onDiscard }: { comment: WebComment; onEdit: () => void; onDiscard: () => void }) => (
  <div className={`comment ${comment.isOutdated ? 'outdated' : ''}`}>
    <div className="comment-head">
      {comment.isSending ? <SendRegular fontSize={16} /> : comment.isOutdated ? <HistoryRegular fontSize={16} /> : <CommentRegular fontSize={16} />}
      <strong>{linesOf(comment)}</strong>
      {comment.isOutdated && <span className="muted">The code changed since</span>}
      {comment.isSending && <span className="muted">On its way to the chat</span>}
      <span className="push" />
      {!comment.isSending && <Tool icon={<EditRegular />} label="Edit the comment" onPress={onEdit} />}
      {!comment.isSending && <Tool icon={<DeleteRegular />} label="Delete the comment" onPress={onDiscard} />}
    </div>
    {(comment.selected || comment.isOutdated) && <code className="quote">{comment.selected ?? comment.code}</code>}
    <p>{comment.text}</p>
  </div>
)
