import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, flag, list, number, oneOf, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import { replyInThread, updateComment, updateThread } from '../store/threads'
import type { KeptComment, Side } from '../domain/comment'
import { anchored } from '../domain/comment-anchor'
import { comment } from '../domain/shapes'
import type { Settings } from '../settings'
import {
  dropComment,
  readComments,
  saveComment,
  sendingFolders,
  toShown,
} from '../store/comments'
import { sendComments } from './send-review'

export const about = 'Adds or changes a review comment, or replies to and resolves its thread.'
export const answersFor = ['git']
export const input = fields(
  { change: oneOf('add', 'edit', 'keep', 'delete', 'reply', 'resolve') },
  {
    id: text,
    path: text,
    line: number,
    endLine: number,
    code: text,
    side: oneOf('old', 'new'),
    version: text,
    text,
    send: flag,
  },
)
export const output = fields({ comments: list(comment) })

type CommentChange = ValueOf<typeof input>

const FILE_CHANGED = 'This file changed after you opened it. Reload it, then comment.'
export const NOT_FREE = 'This comment is being sent or was already sent, so you cannot change it.'

export const addComment = async (
  reviewed: ReviewedFolder,
  request: CommentChange,
  isSuggested?: boolean,
): Promise<string> => {
  const { core, folder } = reviewed
  const { path, line, endLine, code, side = 'new', version, text } = request
  if (!path || !text?.trim()) throw new Problem('invalid-input', 'A comment needs a file and some text.')

  const files = await reviewed.readFiles()
  const file = files.find(candidate => candidate.path === path)
  if (!file) throw new Problem('refused', `${path} has no changes.`)
  if (version && version !== file.version) throw new Problem('changed', FILE_CHANGED)

  const own = { id: crypto.randomUUID(), path, text, version: file.version }
  const comment: KeptComment = isSuggested ? { ...own, isSuggested } : own
  if (line === undefined) {
    await saveComment(core, folder, comment)
    return comment.id
  }

  const whole = (await reviewed.readWhole(path)) ?? file
  await saveComment(core, folder, anchored({ ...comment, line, side }, whole, endLine, code))
  return comment.id
}

const unsentComment = async (reviewed: ReviewedFolder, id?: string): Promise<KeptComment> => {
  const { core, folder } = reviewed
  if (sendingFolders.has(folder)) throw new Problem('refused', NOT_FREE)

  const comments = await readComments(core, folder)
  const comment = comments.find(candidate => candidate.id === id)
  if (!comment) throw new Problem('refused', 'This comment no longer exists.')
  if (comment.isSent) throw new Problem('refused', NOT_FREE)
  return comment
}

const editComment = async (reviewed: ReviewedFolder, comment: KeptComment, request: CommentChange) => {
  const { core, folder } = reviewed
  const { text = comment.text, endLine, code } = request
  const isChange = request.text !== undefined || endLine !== undefined || code !== undefined
  if (!isChange || !text.trim()) throw new Problem('invalid-input', 'A comment needs some text.')

  const edited = { ...comment, text }
  if (endLine === undefined && code === undefined) return saveComment(core, folder, edited)

  const files = await reviewed.readFiles()
  const file = files.find(candidate => candidate.path === comment.path)
  if (!file || file.version !== comment.version) throw new Problem('changed', FILE_CHANGED)
  const whole = (await reviewed.readWhole(comment.path)) ?? file
  await saveComment(core, folder, anchored(edited, whole, endLine ?? comment.endLine, code ?? comment.selected))
}

const sendAsThread = async (reviewed: ReviewedFolder, commandId: string, id: string) => {
  await sendComments({ reviewed, commandId, asThreads: true, only: id }).catch(async (error: unknown) => {
    const problem = error instanceof Error ? error.message : String(error)
    await updateComment(reviewed, id, comment => ({ ...comment, problem }))
  })
}

const changeUnsent = async (reviewed: ReviewedFolder, request: CommentChange, commandId: string) => {
  const { core, folder } = reviewed
  const comment = await unsentComment(reviewed, request.id)
  if (request.change === 'delete') return dropComment(core, folder, comment.id)
  if (request.change !== 'keep') return editComment(reviewed, comment, request)

  await saveComment(core, folder, { ...comment, isSuggested: undefined })
  if (request.send) await sendAsThread(reviewed, commandId, comment.id)
}

export const changeComment = async (
  reviewed: ReviewedFolder,
  request: CommentChange,
  commandId: string = crypto.randomUUID(),
) => {
  const { core, folder } = reviewed
  if (request.change === 'add') {
    const id = await addComment(reviewed, request)
    if (request.send) await sendAsThread(reviewed, commandId, id)
  } else if (request.change === 'reply') {
    await replyInThread(reviewed, commandId, request.id, request.text)
  } else if (request.change === 'resolve') {
    await updateThread(reviewed, request.id ?? '', thread => ({ ...thread, state: 'resolved' }))
  } else {
    await changeUnsent(reviewed, request, commandId)
  }
  const comments = await readComments(core, folder)
  return { comments: comments.map(toShown) }
}

export default async (asked: Asked<Settings, CommentChange>) => {
  const reviewed = await reviewedFolder(asked)
  return changeComment(reviewed, asked.input, asked.commandId)
}
