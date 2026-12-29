import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { notFound, SAFE_HEADERS } from './responses'

const HTML = 'text/html; charset=utf-8'
const SCRIPT = 'text/javascript; charset=utf-8'
const STYLE = 'text/css; charset=utf-8'
const FONT = 'font/ttf'

const NAMED: Record<string, { file: string; type: string }> = {
  '/': { file: 'index.html', type: HTML },
  '/app.js': { file: 'app.js', type: SCRIPT },
  '/app.css': { file: 'app.css', type: STYLE },
  '/editor.worker.js': { file: 'editor.worker.js', type: SCRIPT },
  '/codicon.ttf': { file: 'codicon.ttf', type: FONT },
}
const CHUNK = /^\/(chunk-[a-z0-9]+\.(js|css))$/u

const pageOf = (path: string) => {
  const chunk = CHUNK.exec(path)
  if (!chunk) return NAMED[path]
  return { file: chunk[1]!, type: chunk[2] === 'js' ? SCRIPT : STYLE }
}

export const pageFiles = (pageFolder: string) => {
  const zipped = new Map<string, { tag: string; bytes: Uint8Array<ArrayBuffer> }>()

  const zippedOf = async (path: string, tag: string): Promise<Uint8Array<ArrayBuffer>> => {
    const kept = zipped.get(path)
    if (kept?.tag === tag) return kept.bytes
    const bytes = Bun.gzipSync(await Bun.file(path).bytes())
    zipped.set(path, { tag, bytes })
    return bytes
  }

  return async (request: Request, pathname: string): Promise<Response> => {
    const page = pageOf(pathname)
    const path = page && join(pageFolder, page.file)
    if (!page || !path || !existsSync(path)) return notFound()

    const { size, mtimeMs } = statSync(path)
    const tag = `"${size}-${Math.round(mtimeMs)}"`
    const headers = { ...SAFE_HEADERS, 'cache-control': 'no-cache', 'content-type': page.type, etag: tag }
    if (request.headers.get('if-none-match') === tag) return new Response(null, { status: 304, headers })
    if (!request.headers.get('accept-encoding')?.includes('gzip')) return new Response(Bun.file(path), { headers })

    const zipHeaders = { ...headers, 'content-encoding': 'gzip', vary: 'accept-encoding' }
    return new Response(await zippedOf(path, tag), { headers: zipHeaders })
  }
}
