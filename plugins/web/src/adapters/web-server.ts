import { Problem } from '@imhalawa/forge-sdk'
import { join } from 'node:path'

import { readKey } from './access-key'
import { type Call, callCore, inspectPlugin, installPlugin, ZIP_LIMIT } from './core-calls'
import { eventStream } from './event-stream'
import { notFound, problemResponse, SAFE_HEADERS } from './responses'

type Options = {
  port: number
  dataFolder: string
  pageFolder: string
  call: Call
}

export type WebServer = ReturnType<typeof startServer>

const HOST = '127.0.0.1'
const KEY_HEADER = 'x-forge-key'
const FORBIDDEN_STATUS = 403

const PAGE_FILES: Record<string, { file: string; type: string }> = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8' },
  '/app.css': { file: 'app.css', type: 'text/css; charset=utf-8' },
  '/editor.worker.js': { file: 'editor.worker.js', type: 'text/javascript; charset=utf-8' },
  '/codicon.ttf': { file: 'codicon.ttf', type: 'font/ttf' },
  '/inter.woff2': { file: 'inter.woff2', type: 'font/woff2' },
  '/jetbrains-mono.woff2': { file: 'jetbrains-mono.woff2', type: 'font/woff2' },
}

export const startServer = ({ port, dataFolder, pageFolder, call }: Options) => {
  const key = readKey(dataFolder)
  const events = eventStream()

  const isAllowed = (request: Request, ownHost: string): boolean => {
    const origin = request.headers.get('origin')
    const isOwnOrigin = origin === null || origin === `http://${ownHost}`
    return isOwnOrigin && request.headers.get(KEY_HEADER) === key
  }

  const pageFile = (path: string): Response => {
    const page = PAGE_FILES[path]
    if (!page) return notFound()
    const file = Bun.file(join(pageFolder, page.file))
    return new Response(file, { headers: { ...SAFE_HEADERS, 'content-type': page.type } })
  }

  const answer = async (request: Request, server: Bun.Server<undefined>): Promise<Response> => {
    const ownHost = `${HOST}:${server.port}`
    if (request.headers.get('host') !== ownHost) return notFound()

    const { pathname } = new URL(request.url)
    const route = `${request.method} ${pathname}`
    if (request.method === 'GET' && !pathname.startsWith('/api/')) return pageFile(pathname)
    if (!pathname.startsWith('/api/')) return notFound()
    if (!isAllowed(request, ownHost)) {
      const refused = new Problem('refused', 'Open this page again from forge.')
      return problemResponse(refused, FORBIDDEN_STATUS)
    }

    server.timeout(request, 0)
    if (route === 'POST /api/call') return callCore(request, call)
    if (route === 'POST /api/plugins/inspect') return inspectPlugin(request, call)
    if (route === 'POST /api/plugins') return installPlugin(request, call)
    return route === 'GET /api/events' ? events.open() : notFound()
  }

  const listen = (wanted: number) =>
    Bun.serve({ hostname: HOST, port: wanted, maxRequestBodySize: ZIP_LIMIT, fetch: answer })

  const listenWhereFree = () => {
    try {
      return listen(port)
    } catch {
      return listen(0)
    }
  }
  const server = listenWhereFree()

  return {
    url: `http://${HOST}:${server.port}`,
    key,
    link: (about?: string): string => {
      const target = new URLSearchParams(about ? { key, about } : { key })
      return `http://${HOST}:${server.port}/#${target}`
    },
    tell: events.tell,
    stop: () => server.stop(true),
  }
}
