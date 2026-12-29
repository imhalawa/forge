import type { Core, Link } from '@imhalawa/forge-sdk'
import type { ReviewedFolder } from '../src/adapters/reviewed-folder'
import type { ChangedFile } from '../src/domain/changed-file'

export const FOLDER = '/acme/acme-api'

type Sent = {
  name: string
  address?: string
  input?: unknown
}

type Made = {
  files: ChangedFile[]
  links?: Link[]
  sendFails?: boolean
  gone?: string[]
  tests?: unknown
  onSend?: () => Promise<unknown>
}

export const madeUpReview = ({ files, links = [], sendFails, gone = [], tests, onSend }: Made) => {
  const documents = new Map<string, unknown>()
  const asked: Sent[] = []
  const events: string[] = []
  const staged: string[] = []

  const core = {
    request: async (name: string, { address, input }: Sent) => {
      asked.push({ name, address, input })
      if (name === 'read-test-results') return tests
      if (name === 'send-session-message') {
        await onSend?.()
        if (sendFails || gone.includes(address!)) throw new Error('the session is gone')
      }
      return name === 'start-session' ? { address: 'claude:reviewer' } : {}
    },
    links: async () => links,
    get: async (collection: string, key: string) => {
      const value = documents.get(`${collection}/${key}`)
      return value === undefined ? undefined : { key, version: 1, value }
    },
    list: async (collection: string, prefix: string) => {
      const found = [...documents].filter(([key]) => key.startsWith(`${collection}/${prefix}`))
      return found.map(([key, value]) => ({ key, version: 1, value }))
    },
    put: async (collection: string, key: string, value: unknown) => documents.set(`${collection}/${key}`, value),
    delete: async (collection: string, key: string) => documents.delete(`${collection}/${key}`),
    publish: async ({ name }: { name: string }) => events.push(name),
    changed: async () => 0,
  }
  const reviewed: ReviewedFolder = {
    core: core as unknown as Core,
    folder: FOLDER,
    readFiles: async () => files,
    readWhole: async path => files.find(file => file.path === path),
    readBranch: async () => ({ branch: 'ACME-1-widget' }),
    allow: async versions => void staged.push(...Object.keys(versions)),
  }
  return { reviewed, asked, events, staged }
}
