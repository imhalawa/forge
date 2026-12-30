import { Problem } from '@imhalawa/forge-sdk'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { answerWith, problemResponse } from './responses'

export type Call = (method: string, parameters: Record<string, unknown>) => Promise<unknown>

const CALL_LIMIT = 2_000_000
export const ZIP_LIMIT = 30_000_000
const TOO_LARGE_STATUS = 413

const ALLOWED_METHODS = new Set([
  'request',
  'links',
  'events',
  'events.last',
  'events.notices',
  'plugins.list',
  'plugins.switch',
  'plugins.remove',
  'themes.list',
  'themes.remove',
  'catalog',
  'settings.get',
  'settings.save',
  'store.get',
  'store.list',
])

const isFields = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const readCall = (text: string): { method: string; params: Record<string, unknown> } => {
  const body: unknown = JSON.parse(text)
  if (!isFields(body) || typeof body.method !== 'string') {
    throw new Problem('invalid-input', 'The request has no method name.')
  }

  const params = isFields(body.params) ? body.params : {}
  return { method: body.method, params }
}

export const callCore = async (request: Request, call: Call): Promise<Response> => {
  try {
    const text = await request.text()
    if (text.length > CALL_LIMIT) {
      return problemResponse(new Problem('too-large', 'The request is larger than 2 MB.'), TOO_LARGE_STATUS)
    }

    const { method, params } = readCall(text)
    if (!ALLOWED_METHODS.has(method)) throw new Problem('refused', `The web page is not allowed to call "${method}".`)

    const value = await call(method, params)
    return answerWith(value)
  } catch (error) {
    return problemResponse(error)
  }
}

const withZip = async (request: Request, use: (path: string) => Promise<unknown>): Promise<Response> => {
  const folder = mkdtempSync(join(tmpdir(), 'forge-web-'))
  try {
    const bytes = await request.arrayBuffer()
    if (bytes.byteLength > ZIP_LIMIT) {
      const tooLarge = new Problem('too-large', 'The zip file is larger than 30 MB. Choose a smaller file.')
      return problemResponse(tooLarge, TOO_LARGE_STATUS)
    }

    const path = join(folder, 'upload.zip')
    await Bun.write(path, bytes)
    const value = await use(path)
    return answerWith(value)
  } catch (error) {
    return problemResponse(error)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

export const inspectPlugin = (request: Request, call: Call): Promise<Response> =>
  withZip(request, path => call('plugins.inspect', { path }))

export const installPlugin = (request: Request, call: Call): Promise<Response> =>
  withZip(request, path => call('plugins.install', { path }))

export const installTheme = (request: Request, call: Call): Promise<Response> =>
  withZip(request, path => call('themes.install', { path }))
