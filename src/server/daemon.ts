import type { Database } from 'bun:sqlite'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { isObject, isText, type JsonObject } from '../scripts/json'
import type { Host, Pipelines } from '../adapters/adapter'
import { github, TOOL_PATH } from '../adapters/github/github'
import { createPoller } from '../adapters/poller'
import { storeOver } from '../adapters/store'
import type { Settings } from '../../types'
import { teamcity } from '../adapters/teamcity/teamcity'
import { type Found, type States, withUnmapped } from '../state/vendor-states'
import { chatReportOf, putChat } from './chats'
import { handle, start, textResult } from './mcp'
import { promptsFor, settlePrompt } from './review-drafts'
import { connect, home, lease } from './store'
import { fillTrackerUrls } from './repairs'
import { startWeb } from './web'

const CYCLE_MS = 15_000
const OWNERSHIP_CHECK_MS = 100
const OLD_READERS_LEASE = 'poll'
const OLD_READERS_LEASE_SECONDS = 120

export const socketPath = (directory = home()) => join(directory, 'forge.sock')
export const lockPath = (directory = home()) => join(directory, 'forge.lock')

export const pluginVersion = (): string => {
  try { return String(JSON.parse(readFileSync(join(import.meta.dir, '..', '..', '.claude-plugin', 'plugin.json'), 'utf8')).version ?? '0') } catch { return '0' }
}

const alive = (pid: number): boolean => {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try { process.kill(pid, 0); return true } catch (error) { return (error as { code?: string }).code === 'EPERM' }
}

export const takeLock = (path: string, pid = process.pid): boolean => {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      writeFileSync(path, String(pid), { flag: 'wx' })
      return true
    } catch (error) {
      if ((error as { code?: string }).code !== 'EEXIST') throw error
      if (alive(Number(readFileSync(path, 'utf8')))) return false
      rmSync(path, { force: true })
    }
  }
  return false
}

const holdsLock = (path: string, pid = process.pid): boolean => {
  try { return Number(readFileSync(path, 'utf8')) === pid } catch { return false }
}

const readJson = <T>(path: string, fallback: T): T => {
  try { return JSON.parse(readFileSync(path, 'utf8')) as T } catch { return fallback }
}

const settingsEnv = (): Record<string, string> => {
  const settings = readJson<{ env?: Record<string, string> }>(join(homedir(), '.claude', 'settings.json'), {})
  return isObject(settings.env) ? settings.env : {}
}

export const daemonHost: Host = {
  run: async (argv, options) => {
    const child = Bun.spawn([...argv], { env: { ...process.env, PATH: `${TOOL_PATH}:${process.env.PATH ?? ''}`, ...options?.env }, stdout: 'pipe', stderr: 'pipe' })
    const stdout = await new Response(child.stdout).text()
    return { exitCode: await child.exited, stdout }
  },
  fetch: async (url, init) => {
    const response = await fetch(url, init)
    return { status: response.status, ok: response.ok, text: await response.text() }
  },
  token: async server => {
    const name = readJson<Settings>(join(homedir(), '.forge', 'config', 'settings.json'), {}).teamcityTokens?.[server]
    return name ? process.env[name] ?? settingsEnv()[name] : undefined
  },
}

const answer = (body: JsonObject | null): Response =>
  body ? Response.json(body) : new Response(null, { status: 204 })

export const startDaemon = (directory = home()) => {
  const database: Database = connect(directory)
  start(database, directory)
  const config = join(homedir(), '.forge', 'config')
  const unseen: Found[] = []
  const store = storeOver(async (tool, argumentList) => {
    const reply = handle(database, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: (argumentList ?? {}) as JsonObject } })
    const result = reply?.result as { content?: { text?: string }[]; isError?: boolean } | undefined
    const text = result?.content?.[0]?.text ?? 'null'
    if (result?.isError) throw new Error(text)
    return JSON.parse(text)
  })
  const poller = createPoller({
    store, adapters: [github, teamcity], host: daemonHost, now: () => Date.now(),
    pipelines: async () => readJson<Pipelines>(join(config, 'pipelines.json'), {}),
    states: async () => readJson<States>(join(config, 'states.json'), {}),
    unmapped: (vendor, field, raw) => { unseen.push({ vendor, field, raw }) },
  })
  const saveUnmapped = () => {
    if (!unseen.length) return
    const path = join(config, 'states.json')
    const before = readJson<States>(path, {})
    const after = withUnmapped(before, unseen.splice(0))
    if (after !== before) writeFileSync(path, `${JSON.stringify(after, null, 2)}\n`)
  }
  const owner = `${Date.now()}-daemon`
  const read = (force: boolean) => {
    lease(database, OLD_READERS_LEASE, owner, OLD_READERS_LEASE_SECONDS, undefined, true)
    fillTrackerUrls(database)
    return poller.cycle(force).finally(saveUnmapped)
  }
  const version = pluginVersion()
  const web = startWeb(database, directory, { config, hasToken: async server => Boolean(await daemonHost.token(server)) })
  const reviewCalls: Record<string, (input: JsonObject) => unknown> = {
    web_link: ({ session, worktree, run }) => web.link({ session: String(session), ...(isText(worktree) ? { worktree } : {}), ...(isText(run) ? { run } : {}) }),
    chat_put: input => putChat(database, chatReportOf(input)),
    review_prompts: ({ session }) => promptsFor(database, String(session)),
    review_prompt_done: ({ id, accepted }) => settlePrompt(database, String(id), accepted === true),
  }
  const reviewCall = (name: string, input: JsonObject): JsonObject => {
    try { return textResult(JSON.stringify(reviewCalls[name]!(input) ?? null)) } catch (error) { return textResult(error instanceof Error ? error.message : String(error), true) }
  }
  rmSync(socketPath(directory), { force: true })
  const server = Bun.serve({
    unix: socketPath(directory),
    fetch: async request => {
      const path = new URL(request.url).pathname
      if (path === '/health') return Response.json({ pid: process.pid, version })
      if (path === '/exit') { setTimeout(() => stop(), 0); return Response.json({ stopping: true }) }
      if (path !== '/rpc') return new Response('not found', { status: 404 })
      const message = await request.json().catch(() => null)
      if (!isObject(message)) return answer({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } })
      const params = isObject(message.params) ? message.params : {}
      if (message.method === 'tools/call' && params.name === 'poll_now') {
        const { reads } = await read(true)
        return answer({ jsonrpc: '2.0', id: message.id ?? null, result: textResult(JSON.stringify({ reads })) })
      }
      if (message.method === 'tools/call' && isText(params.name) && Object.hasOwn(reviewCalls, params.name)) {
        return answer({ jsonrpc: '2.0', id: message.id ?? null, result: reviewCall(params.name, isObject(params.arguments) ? params.arguments : {}) })
      }
      const reply = handle(database, message)
      if (message.method === 'tools/list' && reply && isObject(reply.result) && Array.isArray(reply.result.tools)) {
        reply.result.tools.push({ name: 'poll_now', description: 'Read every PR of every run from GitHub and TeamCity now, and answer once the reads are stored.', inputSchema: { type: 'object' } })
      }
      return answer(reply)
    },
  })
  const timer = setInterval(() => { void read(false).catch(() => undefined) }, CYCLE_MS)
  void read(false).catch(() => undefined)
  const stop = () => {
    clearInterval(timer)
    server.stop(true)
    web.stop()
    if (holdsLock(lockPath(directory))) rmSync(lockPath(directory), { force: true })
    rmSync(socketPath(directory), { force: true })
    database.close()
    process.exit(0)
  }
  process.on('SIGTERM', stop)
  process.on('SIGINT', stop)
  return { stop }
}

export const runDaemon = async (directory = home()) => {
  if (!takeLock(lockPath(directory))) return false
  await Bun.sleep(OWNERSHIP_CHECK_MS)
  if (!holdsLock(lockPath(directory))) return false
  startDaemon(directory)
  return true
}

if (import.meta.main) {
  const directory = process.argv[2] && isText(process.argv[2]) ? process.argv[2] : home()
  if (!(await runDaemon(directory))) process.exit(0)
}
