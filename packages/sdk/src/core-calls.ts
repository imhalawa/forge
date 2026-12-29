import type {
  Answered, Commit, CommitResult, CoreEvent, Link, LinkQuery, NewEvent, NewLink, Request, StoredDocument,
} from './core-types'
import type { Parameters } from './message'
import { VIEW_UPDATED } from './version'

type Call = (method: string, parameters: Parameters) => Promise<unknown>
type RequestOptions = Pick<Request, 'address' | 'input' | 'commandId'>

export type Core = ReturnType<typeof coreCalls>

export const coreCalls = (call: Call) => ({
  call,

  request: async <Value>(name: string, options: RequestOptions = {}): Promise<Value> => {
    const value = await call('request', { name, ...options })
    return value as Value
  },

  requestMany: async <Value>(name: string, addresses: string[], input?: unknown): Promise<Answered<Value>[]> => {
    const answers = await call('request', { name, addresses, input })
    return answers as Answered<Value>[]
  },

  requestEveryone: async <Value>(
    name: string,
    addresses: string[],
    input?: unknown,
  ): Promise<Answered<Value>[]> => {
    const answers = await call('request', { name, addresses, input, everyone: true })
    return answers as Answered<Value>[]
  },

  publish: (event: NewEvent) => call('publish', event) as Promise<number>,

  changed: (address: string) => call('publish', { name: VIEW_UPDATED, address }) as Promise<number>,

  events: (names: string[], after: number) => call('events', { names, after }) as Promise<CoreEvent[]>,

  link: (link: NewLink) => call('link', link),

  unlink: (link: NewLink) => call('unlink', link),

  links: (query: LinkQuery = {}) => call('links', query) as Promise<Link[]>,

  commit: (commit: Commit) => call('commit', commit) as Promise<CommitResult>,

  get: async <Value>(collection: string, key: string): Promise<StoredDocument<Value> | undefined> => {
    const document = await call('store.get', { collection, key })
    return (document ?? undefined) as StoredDocument<Value> | undefined
  },

  list: async <Value>(collection: string, prefix = ''): Promise<StoredDocument<Value>[]> => {
    const documents = await call('store.list', { collection, prefix })
    return documents as StoredDocument<Value>[]
  },

  put: (collection: string, key: string, value: unknown, expects?: number) =>
    call('store.put', { collection, key, value, expects }) as Promise<number>,

  delete: (collection: string, key: string) => call('store.delete', { collection, key }),
})
