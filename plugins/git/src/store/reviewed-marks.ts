import type { Core } from '@imhalawa/forge-sdk'

const COLLECTION = 'reviewed'

type Mark = { path: string; version: string }

const keyOf = (folder: string, path: string): string => `${folder}\n${path}`

export const markReviewed = async (core: Core, folder: string, path: string, version: string, isReviewed: boolean) => {
  if (isReviewed) await core.put(COLLECTION, keyOf(folder, path), { path, version })
  else await core.delete(COLLECTION, keyOf(folder, path))
}

export const readMarks = async (core: Core, folder: string): Promise<Map<string, string>> => {
  const documents = await core.list<Mark>(COLLECTION, keyOf(folder, ''))
  return new Map(documents.map(({ value }) => [value.path, value.version]))
}
