import { afterEach, expect, test } from 'bun:test'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { lockPath, socketPath, takeLock } from '../../src/server/daemon'
import { ensureDaemon, forward, isOlder } from '../../src/server/main'

const DAEMON = join(import.meta.dir, '..', '..', 'src', 'server', 'daemon.ts')
const folders: string[] = []

const folder = () => {
  const made = mkdtempSync(join(tmpdir(), 'forge-daemon-'))
  folders.push(made)
  return made
}

const health = async (directory: string) => {
  try { return await (await fetch('http://forge/health', { unix: socketPath(directory) } as RequestInit)).json() as { pid: number; version: string } } catch { return undefined }
}

const stop = async (directory: string) => {
  await fetch('http://forge/exit', { unix: socketPath(directory), method: 'POST', body: '' } as RequestInit).catch(() => undefined)
  for (let waited = 0; waited < 3000 && await health(directory); waited += 50) await Bun.sleep(50)
}

afterEach(async () => {
  for (const directory of folders.splice(0)) await stop(directory)
})

test('a lock held by a live process is not taken; a lock left by a dead one is', () => {
  const directory = folder()
  expect(takeLock(lockPath(directory))).toBe(true)
  expect(takeLock(lockPath(directory), 999_999_999)).toBe(false)
  writeFileSync(lockPath(directory), '999999999')
  expect(takeLock(lockPath(directory))).toBe(true)
})

test('versions compare part by part', () => {
  expect(isOlder('0.15.9', '0.15.68')).toBe(true)
  expect(isOlder('0.15.68', '0.15.68')).toBe(false)
  expect(isOlder('0.16.0', '0.15.68')).toBe(false)
})

test('the first session that finds the server down starts it, and a second start leaves the one server running', async () => {
  const directory = folder()
  expect(await health(directory)).toBeUndefined()
  expect(await ensureDaemon(directory, '1.0.0')).toBe(true)
  const first = await health(directory)
  expect(first?.pid).toBeGreaterThan(0)
  expect(await ensureDaemon(directory, '0.9.0')).toBe(true)
  expect((await health(directory))?.pid).toBe(first?.pid)
}, 15_000)

test('two servers started at once leave exactly one running', async () => {
  const directory = folder()
  const children = [0, 1, 2].map(() => spawn(process.execPath, [DAEMON, directory], { stdio: 'ignore' }))
  const exits = await Promise.race([
    Promise.all(children.map(child => new Promise<number>(resolve => child.on('exit', code => resolve(code ?? 0))))),
    Bun.sleep(3000).then(() => null),
  ])
  const running = children.filter(child => child.exitCode === null)
  expect(running).toHaveLength(1)
  expect(exits).toBeNull()
  expect((await health(directory))?.pid).toBe(running[0]?.pid)
}, 15_000)

test('a session passes its store calls through to the one server, which lists poll_now', async () => {
  const directory = folder()
  await ensureDaemon(directory, '1.0.0')
  const list = JSON.parse((await forward(directory, JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })))!)
  expect(list.result.tools.map((tool: { name: string }) => tool.name)).toEqual(expect.arrayContaining(['status', 'session_seen', 'events_take', 'jira_get', 'poll_now']))
  const seen = JSON.parse((await forward(directory, JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'session_seen', arguments: { id: 'session-1', cwd: '/w' } } })))!)
  expect(JSON.parse(seen.result.content[0].text)).toEqual([expect.objectContaining({ id: 'session-1', cwd: '/w' })])
  expect(await forward(directory, JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }))).toBeNull()
}, 15_000)

test('a session with a newer forge replaces an older server, so the newest code does the reads', async () => {
  const directory = folder()
  const old = spawn(process.execPath, [DAEMON, directory], { stdio: 'ignore' })
  for (let waited = 0; waited < 5000 && !await health(directory); waited += 50) await Bun.sleep(50)
  const before = await health(directory)
  expect(before?.pid).toBe(old.pid)
  expect(await ensureDaemon(directory, '999.0.0')).toBe(true)
  const after = await health(directory)
  expect(after?.pid).not.toBe(before?.pid)
  expect(existsSync(lockPath(directory))).toBe(true)
}, 20_000)
