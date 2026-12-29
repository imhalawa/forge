import type { Core } from '@imhalawa/forge-sdk'

const COLLECTION = 'reviewed'
const TEXTS = 'reviewed-text'

export type Mark = { path: string; version: string; hasText?: boolean }

const keyOf = (folder: string, path: string): string => `${folder}\n${path}`

export const markReviewed = async (core: Core, folder: string, path: string, version: string, text?: string) => {
  const key = keyOf(folder, path)
  if (text !== undefined) await core.put(TEXTS, key, { text })
  await core.put(COLLECTION, key, { path, version, ...(text !== undefined && { hasText: true }) })
}

export const unmarkReviewed = async (core: Core, folder: string, path: string) => {
  await core.delete(COLLECTION, keyOf(folder, path))
}

export const readMarks = async (core: Core, folder: string): Promise<Map<string, Mark>> => {
  const documents = await core.list<Mark>(COLLECTION, keyOf(folder, ''))
  return new Map(documents.map(({ value }) => [value.path, value]))
}

export const readMarkedText = async (core: Core, folder: string, path: string): Promise<string | undefined> => {
  const document = await core.get<{ text: string }>(TEXTS, keyOf(folder, path))
  return document?.value.text
}
