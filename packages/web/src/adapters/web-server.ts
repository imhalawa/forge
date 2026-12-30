import { Problem } from '@imhalawa/forge-sdk'

import { readKey } from './access-key'
import { attachments } from './attachments'
import { type Call, callCore, inspectPlugin, installPlugin, installTheme, ZIP_LIMIT } from './core-calls'
import { eventStream } from './event-stream'
import { pageFiles } from './page-files'
import { pluginPages } from './plugin-page'
import { notFound, problemResponse } from './responses'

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
const ATTACHMENTS = '/api/attachments'

export const startServer = ({ port, dataFolder, pageFolder, call }: Options) => {
  const key = readKey(dataFolder)
  const events = eventStream()

  const isAllowed = (request: Request, ownHost: string): boolean => {
    const origin = request.headers.get('origin')
    const isOwnOrigin = origin === null || origin === `http://${ownHost}`
    return isOwnOrigin && request.headers.get(KEY_HEADER) === key
  }

  const pageFile = pageFiles(pageFolder)
  const pluginPage = pluginPages(call)
  const attached = attachments(dataFolder)

  const answer = async (request: Request, server: Bun.Server<undefined>): Promise<Response> => {
    const ownHost = `${HOST}:${server.port}`
    if (request.headers.get('host') !== ownHost) return notFound()

    const { pathname } = new URL(request.url)
    const route = `${request.method} ${pathname}`
    if (request.method === 'GET' && pathname.startsWith('/plugins/')) return pluginPage(request, pathname)
    if (request.method === 'GET' && !pathname.startsWith('/api/')) return pageFile(request, pathname)
    if (!pathname.startsWith('/api/')) return notFound()
    if (!isAllowed(request, ownHost)) {
      const refused = new Problem('refused', 'Access denied. Open the page again with a new link from Forge.')
      return problemResponse(refused, FORBIDDEN_STATUS)
    }

    server.timeout(request, 0)
    if (route === 'POST /api/call') return callCore(request, call)
    if (route === 'POST /api/plugins/inspect') return inspectPlugin(request, call)
    if (route === 'POST /api/plugins') return installPlugin(request, call)
    if (route === 'POST /api/themes') return installTheme(request, call)
    if (route === `POST ${ATTACHMENTS}`) return attached.keep(request)
    if (route.startsWith(`GET ${ATTACHMENTS}/`)) return attached.give(pathname.slice(ATTACHMENTS.length + 1))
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
