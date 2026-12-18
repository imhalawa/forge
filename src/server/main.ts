import { spawn } from 'node:child_process'
import { join } from 'node:path'

import { pluginVersion, socketPath } from './daemon'
import { home } from './store'

const START_WAIT_MS = 5_000
const STEP_MS = 100
const DAEMON = join(import.meta.dir, 'daemon.ts')

async function* readLines(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder()
  let buffered = ''
  for await (const chunk of stream) {
    buffered += decoder.decode(chunk, { stream: true })
    const parts = buffered.split('\n')
    buffered = parts.pop() ?? ''
    yield* parts
  }
  if (buffered !== '') yield buffered
}

export const isOlder = (version: string, than: string): boolean => {
  const first = version.split('.').map(Number)
  const second = than.split('.').map(Number)
  for (let index = 0; index < Math.max(first.length, second.length); index++) {
    const difference = (first[index] ?? 0) - (second[index] ?? 0)
    if (difference !== 0) return difference < 0
  }
  return false
}

const ask = (directory: string, path: string, body?: string) =>
  fetch(`http://forge${path}`, { unix: socketPath(directory), method: body === undefined ? 'GET' : 'POST', ...(body === undefined ? {} : { body }) } as RequestInit)

const health = async (directory: string): Promise<{ version: string } | undefined> => {
  try {
    const response = await ask(directory, '/health')
    return response.ok ? await response.json() as { version: string } : undefined
  } catch { return undefined }
}

const waitFor = async (directory: string, up: boolean): Promise<boolean> => {
  for (let waited = 0; waited < START_WAIT_MS; waited += STEP_MS) {
    if (Boolean(await health(directory)) === up) return true
    await Bun.sleep(STEP_MS)
  }
  return false
}

export const ensureDaemon = async (directory = home(), version = pluginVersion()): Promise<boolean> => {
  const running = await health(directory)
  if (running && !isOlder(running.version, version)) return true
  if (running) {
    await ask(directory, '/exit', '').catch(() => undefined)
    await waitFor(directory, false)
  }
  spawn(process.execPath, [DAEMON, directory], { detached: true, stdio: 'ignore' }).unref()
  return waitFor(directory, true)
}

export const forward = async (directory: string, line: string): Promise<string | null> => {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ask(directory, '/rpc', line)
      if (response.status === 204) return null
      if (response.ok) return await response.text()
    } catch {}
    await ensureDaemon(directory)
  }
  return JSON.stringify({ jsonrpc: '2.0', id: idOf(line), error: { code: -32603, message: 'the forge server did not start' } })
}

const idOf = (line: string) => {
  try { return (JSON.parse(line) as { id?: unknown }).id ?? null } catch { return null }
}

export async function main(): Promise<void> {
  const directory = home()
  await ensureDaemon(directory)
  for await (const line of readLines(Bun.stdin.stream())) {
    if (line.trim() === '') continue
    const reply = await forward(directory, line)
    if (reply) process.stdout.write(`${reply}\n`)
  }
}

if (import.meta.main) await main()
