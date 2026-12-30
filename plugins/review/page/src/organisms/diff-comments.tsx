import { Card, Textarea, Button } from '@fluentui/react-components'
import {
  BotSparkleRegular, CheckmarkRegular,
  CheckmarkCircleRegular, ChevronDownRegular, ChevronRightRegular, CommentRegular, DeleteRegular, DismissRegular,
  EditRegular, HistoryRegular, SendRegular, SpinnerIosRegular,
} from '@fluentui/react-icons'
import { useState } from 'react'
import { AttachButton, Markdown, Tool, useAttach, withAdded } from '@imhalawa/forge-web/ui'

import type { ReviewComment, Side, Writing } from '../domain/review'
import { threadWords } from '../domain/thread-mark'
import { Thread } from './thread'

type Range = { line?: number; endLine?: number; side?: Side }

export const placeOf = ({ line, endLine = line, side }: Range): string => {
  if (line === undefined) return 'The whole file'
  const numbers = line === endLine ? ` ${line}` : `s ${line} to ${endLine}`
  return side === 'old' ? `Removed line${numbers}` : `Line${numbers}`
}

type BoxProps = {
  writing: Writing
  onType: (text: string) => void
  onSave: (text: string) => Promise<void>
  onCancel: () => void
}

export const CommentBox = ({ writing, onType, onSave, onCancel }: BoxProps) => {
  const [text, setText] = useState(writing.text)
  const [isSaving, setIsSaving] = useState(false)
  const files = useAttach(markdown => setText(before => {
    const next = withAdded(before, markdown)
    onType(next)
    return next
  }))
  const save = () => {
    if (!text.trim() || isSaving || files.isAttaching) return
    setIsSaving(true)
    void onSave(text.trim()).finally(() => setIsSaving(false))
  }
  return (
    <div className="comment" {...files.drops}>
      <div className="comment-head">
        <EditRegular fontSize={16} aria-hidden="true" />
        <strong>{placeOf(writing)}</strong>
        <span className="push" />
        <AttachButton isBusy={files.isAttaching} onFiles={chosen => void files.attach(chosen)} />
        <Tool icon={<DismissRegular />} label="Cancel" onPress={onCancel} />
        <Tool icon={<CheckmarkRegular />} label="Save the comment" keys="Enter" isMain onPress={save} />
      </div>
      {writing.code && <code className="quote">{writing.code}</code>}
      <Textarea
        autoFocus
        readOnly={isSaving}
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
      {files.problem && <p className="note">Not attached: {files.problem}</p>}
    </div>
  )
}

type CommentProps = {
  comment: ReviewComment
  onEdit: () => void
  onDelete: () => void
  onKeep: () => void
  onReply: (text: string) => Promise<boolean>
  onResolve: () => void
  isGone?: boolean
  isChanged?: boolean
}

const ICONS = {
  'Suggested by an agent': BotSparkleRegular,
  'Waiting for the agent': SendRegular,
  'The agent is working': SpinnerIosRegular,
  'Answered': CommentRegular,
  'Resolved': CheckmarkCircleRegular,
  'Sent': SendRegular,
  'The code changed since': HistoryRegular,
  'Not sent yet': CommentRegular,
}

const quotes = ({ code, isOutdated, line, endLine = line }: ReviewComment): boolean =>
  code !== undefined && (isOutdated === true || line !== endLine)

export const Comment = (props: CommentProps) => {
  const { comment, onEdit, onDelete, onKeep, onReply, onResolve, isGone, isChanged } = props
  const [isOpened, setIsOpened] = useState(false)
  const isResolved = comment.state === 'resolved'
  const words = threadWords(comment)
  const Icon = ICONS[words]
  const removal = comment.isSuggested ? 'Dismiss the comment' : 'Delete the comment'
  const looks = [comment.isOutdated && !comment.state && 'outdated', comment.isSuggested && 'suggested'].filter(Boolean)
  const place = isChanged ? `${placeOf(comment)}, code changed` : placeOf(comment)
  const where = isGone ? `Was ${placeOf(comment).toLowerCase()}, code gone` : place
  if (isResolved && !isOpened) {
    return (
      <Card appearance="outline" className="comment folded" data-state={comment.state}>
        <Button appearance="subtle" className="comment-head" aria-expanded={false} onClick={() => setIsOpened(true)}>
          <ChevronRightRegular fontSize={16} aria-hidden="true" />
          <Icon className="state" fontSize={16} aria-hidden="true" />
          <strong>{where}</strong>
          <span className="said">{words}</span>
          <span className="muted cut">{comment.text.split('\n')[0]}</span>
        </Button>
      </Card>
    )
  }
  return (
    <Card appearance="outline" className={['comment', ...looks].join(' ')} data-state={comment.state}>
      <div className="comment-head">
        {isResolved && (
          <Tool icon={<ChevronDownRegular />} label="Fold this thread" onPress={() => setIsOpened(false)} />
        )}
        <Icon className="state" fontSize={16} aria-hidden="true" />
        <strong>{where}</strong>
        <span className="said">{words}</span>
        <span className="push" />
        {comment.isSuggested && (
          <Tool icon={<CheckmarkRegular />} label="Keep this comment" isMain onPress={onKeep} />
        )}
        {!comment.isSent && <Tool icon={<EditRegular />} label="Edit the comment" onPress={onEdit} />}
        {!comment.isSent && (
          <Tool icon={<DeleteRegular />} label={removal} onPress={onDelete} />
        )}
      </div>
      {(quotes(comment) || isGone || isChanged) && comment.code !== undefined && (
        <code className="quote">{comment.code}</code>
      )}
      <Markdown text={comment.text} />
      {comment.problem && <p className="note">Not sent: {comment.problem}</p>}
      {comment.state && <Thread comment={comment} onReply={onReply} onResolve={onResolve} />}
    </Card>
  )
}
