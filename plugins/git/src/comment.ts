import { Problem } from '@imhalawa/forge-sdk'
import { dropComment, ownComments, readComments, saveComment, toShown } from './comments'
import { anchored } from './anchor'
import { sendingFolders } from './sending'
import type { KeptComment, Side } from './review-types'
import type { ReviewedFolder } from './reviewed-folder'

export const FILE_CHANGED = 'This file changed since you looked. Read it again, then comment.'
export const NOT_FREE = 'This comment is on its way or already sent.'
export const OLD_COMMENT = 'The old Forge keeps this comment. Change it there.'

export type CommentChange = {
  change: 'add' | 'edit' | 'delete'
  id?: string
  path?: string
  line?: number
  endLine?: number
  code?: string
  side?: Side
  version?: string
  text?: string
}

const addComment = async (reviewed: ReviewedFolder, request: CommentChange): Promise<void> => {
  const { core, folder } = reviewed
  const { path, line, endLine, code, side = 'new', version, text } = request
  if (!path || !text?.trim()) throw new Problem('invalid-input', 'A comment needs a file and a text.')

  const files = await reviewed.readFiles()
  const file = files.find(candidate => candidate.path === path)
  if (!file) throw new Problem('refused', `${path} has no changes.`)
  if (version && version !== file.version) throw new Problem('changed', FILE_CHANGED)

  const comment: KeptComment = { id: crypto.randomUUID(), path, text, version: file.version }
  if (line === undefined) return saveComment(core, folder, comment)

  await saveComment(core, folder, anchored({ ...comment, line, side }, file, endLine, code))
}

const unsentComment = async (reviewed: ReviewedFolder, id?: string): Promise<KeptComment> => {
  const { core, folder } = reviewed
  if (sendingFolders.has(folder)) throw new Problem('refused', NOT_FREE)

  const { own, old } = await readComments(core, folder)
  if (old.some(comment => comment.id === id)) throw new Problem('refused', OLD_COMMENT)

  const comment = own.find(candidate => candidate.id === id)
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
  await saveComment(core, folder, anchored(edited, file, endLine ?? comment.endLine, code ?? comment.selected))
}

export const changeComment = async (reviewed: ReviewedFolder, request: CommentChange) => {
  const { core, folder } = reviewed
  if (request.change === 'add') {
    await addComment(reviewed, request)
  } else {
    const comment = await unsentComment(reviewed, request.id)
    if (request.change === 'delete') {
      await dropComment(core, folder, comment.id)
    } else {
      await editComment(reviewed, comment, request)
    }
  }
  const comments = await ownComments(core, folder)
  return { comments: comments.map(toShown) }
}
