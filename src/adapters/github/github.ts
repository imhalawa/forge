import type { Adapter } from '../adapter'
import { FIELDS, openThreadsOf, parseSignal, type Signal, THREADS_QUERY } from './parse'

export const TOOL_PATH = '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin'

export const github: Adapter = {
  id: 'github',
  applies: () => true,
  read: async (pr, { host, read }) => {
    const out = await host.run(['gh', 'pr', 'view', pr.url, '--json', FIELDS], { env: { PATH: TOOL_PATH } }).catch(() => null)
    if (!out || out.exitCode !== 0) return { ok: false, why: 'unreachable' }
    const signal = parseSignal(out.stdout, read)
    if (!signal) return { ok: false, why: 'unknown' }
    if (signal.state !== 'open') return { ok: true, facet: signal }
    const [, owner, name, , number] = new URL(pr.url).pathname.split('/')
    const threads = await host.run(
      ['gh', 'api', 'graphql', '-f', `query=${THREADS_QUERY}`, '-F', `owner=${owner}`, '-F', `name=${name}`, '-F', `number=${number}`],
      { env: { PATH: TOOL_PATH } },
    ).catch(() => null)
    const openThreads = threads?.exitCode === 0 ? openThreadsOf(threads.stdout) : undefined
    return { ok: true, facet: openThreads === undefined ? signal : { ...signal, openThreads } }
  },
  next: fact => {
    if (!fact) return 0
    const s = fact.facet as Partial<Signal> | null
    if (s?.state === 'closed') return Infinity
    return s?.state === 'merged' && s.mergeCommit ? Infinity : 60_000
  },
}
