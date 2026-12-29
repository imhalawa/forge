import { existsSync } from 'node:fs'
import { join } from 'node:path'

import type { Call } from './core-calls'
import { notFound } from './responses'
import { servedFiles } from './served-file'

type Page = { folder: string; version: string } | null

const PATH = /^\/plugins\/([a-z][a-z0-9-]*)\/([0-9A-Za-z.+-]+)\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:js|css|ttf))$/u

export const pluginPages = (call: Call) => {
  const serve = servedFiles()

  return async (request: Request, pathname: string): Promise<Response> => {
    const [, plugin, version, file] = PATH.exec(pathname) ?? []
    if (!plugin || !file) return notFound()
    const page = (await call('plugins.page', { plugin }).catch(() => null)) as Page
    if (!page || page.version !== version) return notFound()
    const path = join(page.folder, 'page', file)
    return existsSync(path) ? serve(request, path) : notFound()
  }
}
