import type { Adapter, Ctx } from '../adapter'
import { FIELDS, parseSignal, type Signal, THREADS_QUERY, threadsOf } from './parse'

export const TOOL_PATH = '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin'

const AVATAR_SIZE = 48
const PICTURE_MS = 24 * 60 * 60_000
const PICTURE_AS_DATA_URL = 'const response = await fetch(process.argv.at(-1)); if (!response.ok) process.exit(1); process.stdout.write(`data:${response.headers.get("content-type") ?? "image/png"};base64,${Buffer.from(await response.arrayBuffer()).toString("base64")}`)'

const pictureOf = (context: Ctx, login: string): Promise<string | undefined> => {
  const key = `picture:${login}`
  const kept = context.lasting?.get(key)
  if (kept && context.now - kept.at < PICTURE_MS) return kept.value as Promise<string | undefined>
  const value = context.host.run(['bun', '-e', PICTURE_AS_DATA_URL, `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=${AVATAR_SIZE}`])
    .then(result => (result.exitCode === 0 && result.stdout.startsWith('data:image/') ? result.stdout : undefined))
    .catch(() => undefined)
  context.lasting?.set(key, { at: context.now, value })
  return value
}

const picturesOf = async (context: Ctx, logins: string[]): Promise<Record<string, string>> => {
  const found = await Promise.all([...new Set(logins.filter(Boolean))].map(async login => [login, await pictureOf(context, login)] as const))
  return Object.fromEntries(found.filter((entry): entry is readonly [string, string] => entry[1] !== undefined))
}

export const github: Adapter = {
  id: 'github',
  applies: () => true,
  read: async (pullRequest, context) => {
    const { host, read } = context
    const out = await host.run(['gh', 'pr', 'view', pullRequest.url, '--json', FIELDS], { env: { PATH: TOOL_PATH } }).catch(() => null)
    if (!out || out.exitCode !== 0) return { ok: false, why: 'unreachable' }
    const signal = parseSignal(out.stdout, read)
    if (!signal) return { ok: false, why: 'unknown' }
    if (signal.state !== 'open') return { ok: true, facet: signal }
    const [, owner, name, , number] = new URL(pullRequest.url).pathname.split('/')
    const threads = await host.run(
      ['gh', 'api', 'graphql', '-f', `query=${THREADS_QUERY}`, '-F', `owner=${owner}`, '-F', `name=${name}`, '-F', `number=${number}`],
      { env: { PATH: TOOL_PATH } },
    ).catch(() => null)
    const found = threads?.exitCode === 0 ? threadsOf(threads.stdout) : undefined
    const pictures = await picturesOf(context, [...signal.reviewers.map(reviewer => reviewer.login), ...(found ?? []).map(thread => thread.author)])
    const withThreads = found ? { ...signal, openThreads: found.filter(thread => thread.status === 'open').length, threads: found } : signal
    return { ok: true, facet: Object.keys(pictures).length ? { ...withThreads, pictures } : withThreads }
  },
  next: fact => {
    if (!fact) return 0
    const stateItem = fact.facet as Partial<Signal> | null
    if (stateItem?.state === 'closed') return Infinity
    return stateItem?.state === 'merged' && stateItem.mergeCommit ? Infinity : 60_000
  },
}
