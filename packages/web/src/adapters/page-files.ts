import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { notFound } from './responses'
import { servedFiles } from './served-file'

const NAMED: Record<string, string> = {
  '/': 'index.html',
  '/app.js': 'app.js',
  '/app.css': 'app.css',
  '/editor.worker.js': 'editor.worker.js',
  '/codicon.ttf': 'codicon.ttf',
}
const CHUNK = /^\/(chunk-[a-z0-9]+\.(js|css))$/u

export const pageFiles = (pageFolder: string) => {
  const serve = servedFiles()

  return async (request: Request, pathname: string): Promise<Response> => {
    const file = CHUNK.exec(pathname)?.[1] ?? NAMED[pathname]
    const path = file && join(pageFolder, file)
    if (!path || !existsSync(path)) return notFound()
    return serve(request, path)
  }
}
