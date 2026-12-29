import { Problem } from '@imhalawa/forge-sdk'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import { answerWith, notFound, problemResponse, SAFE_HEADERS } from './responses'

const NAME = /^[0-9a-f-]{36}\.[a-z0-9]{1,8}$/u
const EXTENSION = /\.([a-z0-9]{1,8})$/u
const PICTURE_LIMIT = 10_000_000
const FILE_LIMIT = 25_000_000
const TOO_LARGE_STATUS = 413

const PICTURES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
}

export const attachments = (dataFolder: string) => {
  const folder = join(dataFolder, 'attachments')

  const keep = async (request: Request): Promise<Response> => {
    const name = new URL(request.url).searchParams.get('name')?.toLowerCase() ?? ''
    const extension = EXTENSION.exec(name)?.[1] ?? 'bin'
    const limit = extension in PICTURES ? PICTURE_LIMIT : FILE_LIMIT
    const bytes = await request.arrayBuffer()
    if (bytes.byteLength > limit) {
      const tooLarge = new Problem('too-large', `The file is larger than ${limit / 1_000_000} MB.`)
      return problemResponse(tooLarge, TOO_LARGE_STATUS)
    }

    mkdirSync(folder, { recursive: true, mode: 0o700 })
    const path = join(folder, `${crypto.randomUUID()}.${extension}`)
    await Bun.write(path, bytes)
    return answerWith({ path })
  }

  const give = async (name: string): Promise<Response> => {
    const file = Bun.file(join(folder, name))
    if (!NAME.test(name) || !(await file.exists())) return notFound()

    const type = PICTURES[EXTENSION.exec(name)![1]!] ?? 'application/octet-stream'
    return new Response(file, { headers: { ...SAFE_HEADERS, 'content-type': type } })
  }

  return { keep, give }
}
