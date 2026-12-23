import type { Core } from '@imhalawa/forge-sdk'

import type { Comment, KeptComment } from '../domain/comment'

const COLLECTION = 'comments'
const KEY_SEPARATOR = '\n'

const prefixOf = (folder: string): string => `${folder}${KEY_SEPARATOR}`

export const readComments = async (core: Core, folder: string): Promise<KeptComment[]> => {
  const documents = await core.list<KeptComment & { at: number }>(COLLECTION, prefixOf(folder))
  const ordered = documents.map(document => document.value).sort((first, second) => first.at - second.at)
  return ordered.map(({ at, ...comment }) => comment)
}

export const saveComment = async (core: Core, folder: string, comment: KeptComment): Promise<void> => {
  const key = `${prefixOf(folder)}${comment.id}`
  const kept = await core.get<{ at: number }>(COLLECTION, key)
  const at = kept?.value.at ?? Date.now()
  await core.put(COLLECTION, key, { ...comment, at })
}

export const dropComment = async (core: Core, folder: string, id: string): Promise<void> => {
  await core.delete(COLLECTION, `${prefixOf(folder)}${id}`)
}

export const toShown = ({ selected, code, ...comment }: KeptComment): Comment => ({
  ...comment,
  code: selected ?? code,
})

export const sendingFolders = new Set<string>()
