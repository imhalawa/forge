import type { Core } from '@imhalawa/forge-sdk'
import type { Commit } from '@imhalawa/forge-sdk'

export const fakeCore = () => {
  const documents = new Map<string, unknown>()
  const commits: Commit[] = []
  const keyOf = (collection: string, key: string) => `${collection} ${key}`

  const core = {
    get: async (collection: string, key: string) => {
      const value = documents.get(keyOf(collection, key))
      return value === undefined ? undefined : { key, version: 1, value }
    },
    list: async (collection: string, prefix = '') => {
      const found = [...documents].filter(([name]) => name.startsWith(keyOf(collection, prefix)))
      return found.map(([name, value]) => ({ key: name.slice(collection.length + 1), version: 1, value }))
    },
    put: async (collection: string, key: string, value: unknown) => {
      documents.set(keyOf(collection, key), value)
      return 1
    },
    changed: async () => 0,
    delete: async (collection: string, key: string) => {
      documents.delete(keyOf(collection, key))
    },
    commit: async (commit: Commit) => {
      commits.push(commit)
      for (const write of commit.writes ?? []) documents.set(keyOf(write.collection, write.key), write.value)
      return { versions: [], eventIds: [] }
    },
  }

  return { core: core as unknown as Core, documents, commits }
}
