import type { Database } from 'bun:sqlite'
import { chmodSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { isObject, type JsonObject } from '../scripts/json'
import { appActions, type AppOptions } from './app-actions'
import { Refusal } from './refusal'
import { changeOf, reviewActions } from './review-actions'

const HOST = '127.0.0.1'
const KEY_HEADER = 'x-forge-key'
const BODY_LIMIT = 2_000_000
const PAGE = join(import.meta.dir, '..', '..', 'web', 'dist')
const PAGE_FILES: Record<string, { file: string; type: string }> = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8' },
  '/app.css': { file: 'app.css', type: 'text/css; charset=utf-8' },
  '/geist.woff2': { file: 'geist.woff2', type: 'font/woff2' },
  '/geist-mono.woff2': { file: 'geist-mono.woff2', type: 'font/woff2' },
}
const SAFE_HEADERS = {
  'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
}
const OPENERS: Partial<Record<NodeJS.Platform, string[]>> = { darwin: ['open'], win32: ['rundll32', 'url.dll,FileProtocolHandler'] }

const readSettings = (path: string): { port: number; key: string } => {
  try {
    const { port, key } = JSON.parse(readFileSync(path, 'utf8')) as { port?: unknown; key?: unknown }
    if (Number.isInteger(port) && typeof key === 'string' && key.length >= 32) return { port: port as number, key }
  } catch {}
  return { port: 0, key: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex') }
}

export type LinkTarget = { session: string; worktree?: string; run?: string }

export const startWeb = (database: Database, directory: string, options: AppOptions) => {
  const settingsPath = join(directory, 'web.json')
  const { port: usualPort, key } = readSettings(settingsPath)
  const app = appActions(database, options)
  const reviews = reviewActions(database, directory, app.editor)

  const act = async (action: string, body: JsonObject): Promise<unknown> => {
    if (reviews.has(action)) return reviews.act(action, body)
    if (app.has(action)) return app.act(action, body)
    throw new Refusal('not found', 404)
  }

  const answer = async (request: Request, port: number): Promise<Response> => {
    const { pathname } = new URL(request.url)
    if (request.headers.get('host') !== `${HOST}:${port}`) return new Response('not found', { status: 404 })
    const page = PAGE_FILES[pathname]
    if (page && request.method === 'GET') return new Response(Bun.file(join(PAGE, page.file)), { headers: { ...SAFE_HEADERS, 'content-type': page.type } })
    if (!pathname.startsWith('/api/') || request.method !== 'POST') return new Response('not found', { status: 404 })
    if (request.headers.get(KEY_HEADER) !== key) return Response.json({ error: 'Open the review again from forge.' }, { status: 403, headers: SAFE_HEADERS })
    try {
      const body: unknown = await request.json()
      return Response.json(await act(pathname.slice('/api/'.length), isObject(body) ? body : {}), { headers: SAFE_HEADERS })
    } catch (error) {
      return Response.json({ error: error instanceof Error ? error.message : String(error) }, { status: error instanceof Refusal ? error.status : 500, headers: SAFE_HEADERS })
    }
  }

  const listen = (port: number) => Bun.serve({ hostname: HOST, port, maxRequestBodySize: BODY_LIMIT, fetch: (request, server) => answer(request, server.port!) })
  const server = (() => { try { return listen(usualPort) } catch { return listen(0) } })()
  writeFileSync(settingsPath, JSON.stringify({ port: server.port, key }), { mode: 0o600 })
  chmodSync(settingsPath, 0o600)

  return {
    link: ({ session, worktree, run }: LinkTarget) => {
      if (worktree) changeOf(database, worktree)
      const target = new URLSearchParams({ session, key, ...(worktree ? { worktree } : {}), ...(run ? { run } : {}) })
      return { command: [...(OPENERS[process.platform] ?? ['xdg-open']), `http://${HOST}:${server.port}/#${target}`] }
    },
    stop: () => server.stop(true),
  }
}
