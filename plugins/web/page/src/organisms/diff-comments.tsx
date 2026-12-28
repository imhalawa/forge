import { Textarea } from '@fluentui/react-components'
import {
  BotSparkleRegular, CheckmarkRegular,
  CommentRegular, DeleteRegular, DismissRegular, EditRegular, HistoryRegular, SendRegular,
} from '@fluentui/react-icons'
import { useState } from 'react'

import { Tool } from '../atoms/tool'
import type { ReviewComment, Side, Writing } from '../domain/review'

type Range = { line?: number; endLine?: number; side?: Side }

export const placeOf = ({ line, endLine = line, side }: Range): string => {
  if (line === undefined) return 'The whole file'
  const numbers = line === endLine ? ` ${line}` : `s ${line} to ${endLine}`
  return side === 'old' ? `Removed line${numbers}` : `Line${numbers}`
}

type BoxProps = {
  writing: Writing
  onType: (text: string) => void
  onSave: (text: string) => void
  onCancel: () => void
}

export const CommentBox = ({ writing, onType, onSave, onCancel }: BoxProps) => {
  const [text, setText] = useState(writing.text)
  const save = () => {
    if (text.trim()) onSave(text.trim())
  }
  return (
    <div className="comment">
      <div className="comment-head">
        <EditRegular fontSize={16} aria-hidden="true" />
        <strong>{placeOf(writing)}</strong>
        <span className="push" />
        <Tool icon={<DismissRegular />} label="Cancel" onPress={onCancel} />
        <Tool icon={<CheckmarkRegular />} label="Save the comment" keys="Enter" isMain onPress={save} />
      </div>
      {writing.code && <code className="quote">{writing.code}</code>}
      <Textarea
        autoFocus
        value={text}
        rows={2}
        resize="vertical"
        aria-label={`Comment on ${placeOf(writing).toLowerCase()}`}
        placeholder="What should change, or what do you want to know?"
        onChange={(_event, data) => {
          setText(data.value)
          onType(data.value)
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && !text.trim()) onCancel()
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
          event.preventDefault()
          save()
        }}
      />
    </div>
  )
}

type CommentProps = { comment: ReviewComment; onEdit: () => void; onDelete: () => void; onKeep: () => void }

const markOf = ({ isSent, isOutdated, isSuggested }: ReviewComment) => {
  if (isSuggested) return { Icon: BotSparkleRegular, words: 'Suggested by an agent' }
  if (isSent) return { Icon: SendRegular, words: 'Sent' }
  if (isOutdated) return { Icon: HistoryRegular, words: 'The code changed since' }
  return { Icon: CommentRegular, words: 'Not sent yet' }
}

const quotes = ({ code, isOutdated, line, endLine = line }: ReviewComment): boolean =>
  code !== undefined && (isOutdated === true || line !== endLine)

export const Comment = ({ comment, onEdit, onDelete, onKeep }: CommentProps) => {
  const { Icon, words } = markOf(comment)
  const removal = comment.isSuggested ? 'Dismiss the comment' : 'Delete the comment'
  const looks = [comment.isOutdated && 'outdated', comment.isSuggested && 'suggested'].filter(Boolean)
  return (
    <div className={['comment', ...looks].join(' ')}>
      <div className="comment-head">
        <Icon fontSize={16} aria-hidden="true" />
        <strong>{placeOf(comment)}</strong>
        <span className="muted">{words}</span>
        <span className="push" />
        {comment.isSuggested && (
          <Tool icon={<CheckmarkRegular />} label="Keep this comment" isMain onPress={onKeep} />
        )}
        {!comment.isSent && <Tool icon={<EditRegular />} label="Edit the comment" onPress={onEdit} />}
        {!comment.isSent && (
          <Tool icon={<DeleteRegular />} label={removal} onPress={onDelete} />
        )}
      </div>
      {quotes(comment) && <code className="quote">{comment.code}</code>}
      <p className="lines-kept">{comment.text}</p>
    </div>
  )
}
