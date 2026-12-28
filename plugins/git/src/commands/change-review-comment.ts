import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, list, number, oneOf, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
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

export const about = 'Adds, changes or deletes a comment that is not sent yet.'
export const input = fields(
  { change: oneOf('add', 'edit', 'keep', 'delete') },
  {
    id: text,
    path: text,
    line: number,
    endLine: number,
    code: text,
    side: oneOf('old', 'new'),
    version: text,
    text,
  },
)
export const output = fields({ comments: list(comment) })

type CommentChange = ValueOf<typeof input>

const FILE_CHANGED = 'This file changed since you looked. Read it again, then comment.'
export const NOT_FREE = 'This comment is on its way or already sent.'

export const addComment = async (
  reviewed: ReviewedFolder,
  request: CommentChange,
  isSuggested?: boolean,
): Promise<void> => {
  const { core, folder } = reviewed
  const { path, line, endLine, code, side = 'new', version, text } = request
  if (!path || !text?.trim()) throw new Problem('invalid-input', 'A comment needs a file and a text.')

  const files = await reviewed.readFiles()
  const file = files.find(candidate => candidate.path === path)
  if (!file) throw new Problem('refused', `${path} has no changes.`)
  if (version && version !== file.version) throw new Problem('changed', FILE_CHANGED)

  const own = { id: crypto.randomUUID(), path, text, version: file.version }
  const comment: KeptComment = isSuggested ? { ...own, isSuggested } : own
  if (line === undefined) return saveComment(core, folder, comment)

  const whole = (await reviewed.readWhole(path)) ?? file
  await saveComment(core, folder, anchored({ ...comment, line, side }, whole, endLine, code))
}

const unsentComment = async (reviewed: ReviewedFolder, id?: string): Promise<KeptComment> => {
  const { core, folder } = reviewed
  if (sendingFolders.has(folder)) throw new Problem('refused', NOT_FREE)

  const comments = await readComments(core, folder)
  const comment = comments.find(candidate => candidate.id === id)
  if (!comment) throw new Problem('refused', 'That comment is not there any more.')
  if (comment.isSent) throw new Problem('refused', NOT_FREE)
  return comment
}

const editComment = async (reviewed: ReviewedFolder, comment: KeptComment, request: CommentChange) => {
  const { core, folder } = reviewed
  const { text = comment.text, endLine, code } = request
  const isChange = request.text !== undefined || endLine !== undefined || code !== undefined
  if (!isChange || !text.trim()) throw new Problem('invalid-input', 'A comment needs a text.')

  const edited = { ...comment, text }
  if (endLine === undefined && code === undefined) return saveComment(core, folder, edited)

  const files = await reviewed.readFiles()
  const file = files.find(candidate => candidate.path === comment.path)
  if (!file || file.version !== comment.version) throw new Problem('changed', FILE_CHANGED)
  const whole = (await reviewed.readWhole(comment.path)) ?? file
  await saveComment(core, folder, anchored(edited, whole, endLine ?? comment.endLine, code ?? comment.selected))
}

export const changeComment = async (reviewed: ReviewedFolder, request: CommentChange) => {
  const { core, folder } = reviewed
  if (request.change === 'add') {
    await addComment(reviewed, request)
  } else {
    const comment = await unsentComment(reviewed, request.id)
    if (request.change === 'delete') {
      await dropComment(core, folder, comment.id)
    } else if (request.change === 'keep') {
      await saveComment(core, folder, { ...comment, isSuggested: undefined })
    } else {
      await editComment(reviewed, comment, request)
    }
  }
  const comments = await readComments(core, folder)
  return { comments: comments.map(toShown) }
}

export default async (asked: Asked<Settings, CommentChange>) => {
  const reviewed = await reviewedFolder(asked)
  return changeComment(reviewed, asked.input)
}
