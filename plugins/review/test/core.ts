import type { Core, Link } from '../../../packages/sdk/src'
import type { ChangedFile } from '../src/types'

type Sent = {
  contract: string
  address?: string
  input?: unknown
}

type Made = {
  files: ChangedFile[]
  links?: Link[]
  sendFails?: boolean
}

export const madeUpCore = ({ files, links = [], sendFails }: Made) => {
  const documents = new Map<string, unknown>()
  const asked: Sent[] = []
  const events: string[] = []

  const core = {
    request: async (contract: string, { address, input }: Sent) => {
      asked.push({ contract, address, input })
      if (contract === 'send-session-message' && sendFails) throw new Error('the session is gone')
      if (contract === 'read-diff') return { files }
      if (contract === 'read-working-folder') return { branch: 'ACME-1-widget' }
      return {}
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
  }
  return { core: core as unknown as Core, asked, events }
}
