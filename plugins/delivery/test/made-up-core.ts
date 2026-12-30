import { type Commit, type Core, Problem } from '@imhalawa/forge-sdk'

import type { RunRecord } from '../src/domain/run'
import { SETTINGS } from './fixtures'

type Options = { address?: string; input?: unknown }
type Answers = Record<string, (options: Options) => unknown>

export const madeUpCore = (record: RunRecord, answers: Answers = {}, links: unknown[] = []) => {
  const asked: string[] = []
  let version = 1
  let stored = record

  const answer = (name: string, options: Options) => {
    asked.push(name)
    const given = answers[name]
    if (!given) throw new Problem('failed', `nobody answers ${name}`)
    return given(options)
  }
  const core = {
    get: async () => ({ key: 'ACME-1', version, value: structuredClone(stored) }),
    list: async () => [{ key: 'ACME-1', version, value: structuredClone(stored) }],
    links: async () => links,
    request: async (name: string, options: Options = {}) => answer(name, options),
    requestMany: async (name: string, addresses: string[]) =>
      Promise.all(addresses.map(async address => ({ address, value: await answer(name, { address }) }))),
    commit: async ({ writes = [] }: Commit) => {
      for (const { value, expects } of writes) {
        if (expects !== version) throw new Problem('changed', 'it changed since you read it')
        stored = value as RunRecord
        version += 1
      }
      return { versions: [], eventIds: [] }
    },
  }
  const context = { core: core as unknown as Core, settings: SETTINGS, dataFolder: '/tmp/acme' }
  return { context, asked, record: () => stored }
}
