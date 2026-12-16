import type { Adapter } from '../adapter'
import { FIELDS, parseSignal, type Signal } from './parse'

export const TOOL_PATH = '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin'

export const github: Adapter = {
  id: 'github',
  applies: () => true,
  read: async (pr, { host, read }) => {
    const out = await host.run(['gh', 'pr', 'view', pr.url, '--json', FIELDS], { env: { PATH: TOOL_PATH } }).catch(() => null)
    if (!out || out.exitCode !== 0) return { ok: false, why: 'unreachable' }
    const signal = parseSignal(out.stdout, read)
    return signal ? { ok: true, facet: signal } : { ok: false, why: 'unknown' }
  },
  next: fact => {
    if (!fact) return 0
    const s = fact.facet as Partial<Signal> | null
    if (s?.state === 'closed') return Infinity
    return s?.state === 'merged' && s.mergeCommit ? Infinity : 60_000
  },
}
