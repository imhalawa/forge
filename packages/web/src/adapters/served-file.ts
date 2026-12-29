import { statSync } from 'node:fs'

import { SAFE_HEADERS } from './responses'

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  ttf: 'font/ttf',
}

export const servedFiles = () => {
  const zipped = new Map<string, { tag: string; bytes: Uint8Array<ArrayBuffer> }>()

  const zippedOf = async (path: string, tag: string): Promise<Uint8Array<ArrayBuffer>> => {
    const kept = zipped.get(path)
    if (kept?.tag === tag) return kept.bytes
    const bytes = Bun.gzipSync(await Bun.file(path).bytes())
    zipped.set(path, { tag, bytes })
    return bytes
  }

  return async (request: Request, path: string): Promise<Response> => {
    const { size, mtimeMs } = statSync(path)
    const tag = `"${size}-${Math.round(mtimeMs)}"`
    const type = TYPES[path.slice(path.lastIndexOf('.') + 1)]!
    const headers = { ...SAFE_HEADERS, 'cache-control': 'no-cache', 'content-type': type, etag: tag }
    if (request.headers.get('if-none-match') === tag) return new Response(null, { status: 304, headers })
    if (!request.headers.get('accept-encoding')?.includes('gzip')) return new Response(Bun.file(path), { headers })

    const zipHeaders = { ...headers, 'content-encoding': 'gzip', vary: 'accept-encoding' }
    return new Response(await zippedOf(path, tag), { headers: zipHeaders })
  }
}
