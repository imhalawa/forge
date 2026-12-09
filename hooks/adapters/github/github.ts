import type { Adapter } from '../adapter'
import { FIELDS, parseSignal, type Signal } from './parse'

// gh and the system opener live outside the engine's PATH on a Mac.
export const TOOL_PATH = '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin'

// What GitHub says about a PR: checks, reviewers, size, and once merged, the commit it became.
export const github: Adapter = {
  id: 'github',
  applies: () => true,
  read: async (pr, { host }) => {
    const out = await host.run(['gh', 'pr', 'view', pr.url, '--json', FIELDS], { env: { PATH: TOOL_PATH } }).catch(() => null)
    if (!out || out.exitCode !== 0) return { ok: false, why: 'unreachable' }
    const signal = parseSignal(out.stdout)
    return signal ? { ok: true, facet: signal } : { ok: false, why: 'unknown' }
  },
  next: fact => {
    if (!fact) return 0
    const s = fact.facet as Partial<Signal> | null
    if (s?.state === 'CLOSED') return Infinity
    return s?.state === 'MERGED' && s.mergeCommit ? Infinity : 60_000
  },
}
