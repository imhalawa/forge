import { Textarea } from '@fluentui/react-components'
import {
  CheckmarkRegular, CommentRegular, DeleteRegular, DismissRegular, EditRegular, HistoryRegular, SendRegular,
} from '@fluentui/react-icons'
import { useState } from 'react'

import { Tool } from '../atoms/tool'
import type { ReviewComment, Side } from '../library/types'

export type Writing = {
  path: string
  line: number
  endLine?: number
  code?: string
  side: Side
  id?: string
  text: string
}

type Range = { line?: number; endLine?: number; side?: Side }

const placeOf = ({ line, endLine = line, side }: Range): string => {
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

type CommentProps = { comment: ReviewComment; onEdit: () => void; onDelete: () => void }

const markOf = ({ isSent, isOutdated }: ReviewComment) => {
  if (isSent) return { Icon: SendRegular, words: 'Sent' }
  if (isOutdated) return { Icon: HistoryRegular, words: 'The code changed since' }
  return { Icon: CommentRegular, words: 'Not sent yet' }
}

export const Comment = ({ comment, onEdit, onDelete }: CommentProps) => {
  const { Icon, words } = markOf(comment)
  return (
    <div className={`comment ${comment.isOutdated ? 'outdated' : ''}`}>
      <div className="comment-head">
        <Icon fontSize={16} aria-hidden="true" />
        <strong>{placeOf(comment)}</strong>
        <span className="muted">{words}</span>
        <span className="push" />
        {!comment.isSent && <Tool icon={<EditRegular />} label="Edit the comment" onPress={onEdit} />}
        {!comment.isSent && <Tool icon={<DeleteRegular />} label="Delete the comment" onPress={onDelete} />}
      </div>
      {comment.code && <code className="quote">{comment.code}</code>}
      <p className="lines-kept">{comment.text}</p>
    </div>
  )
}
