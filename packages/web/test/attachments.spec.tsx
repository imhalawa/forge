import { afterAll, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'

import { startServer } from '../src/adapters/web-server'
import { Markdown } from '../page/src/atoms/markdown'
import { attachmentOf, markdownFor, withAdded } from '../page/src/domain/attachments'

const dataFolder = mkdtempSync(join(tmpdir(), 'forge-attach-'))
const server = startServer({ port: 0, dataFolder, pageFolder: dataFolder, call: async () => undefined })
afterAll(() => server.stop())

const keyed = { 'x-forge-key': server.key }
const upload = async (name: string, body: string) => {
  const url = `${server.url}/api/attachments?name=${encodeURIComponent(name)}`
  const answer = await fetch(url, { method: 'POST', body, headers: keyed })
  return await answer.json() as { value?: { path: string } }
}

test('keeps an uploaded file on disk, where an agent can read it, and serves it back', async () => {
  const { value } = await upload('screen shot.PNG', 'pixels')
  const file = attachmentOf(value!.path)!

  expect(value!.path.startsWith(join(dataFolder, 'attachments'))).toBe(true)
  expect(readFileSync(value!.path, 'utf8')).toBe('pixels')
  const served = await fetch(`${server.url}/api/attachments/${file}`, { headers: keyed })
  expect(served.headers.get('content-type')).toBe('image/png')
  expect(await served.text()).toBe('pixels')
})

test('never serves a file without the key, and never one outside the folder', async () => {
  const { value } = await upload('a.svg', '<svg/>')
  const file = attachmentOf(value!.path)!

  expect((await fetch(`${server.url}/api/attachments/${file}`)).status).toBe(403)
  expect((await fetch(`${server.url}/api/attachments/..%2Fkey`, { headers: keyed })).status).toBe(404)
  const served = await fetch(`${server.url}/api/attachments/${file}`, { headers: keyed })
  expect(served.headers.get('content-type')).toBe('application/octet-stream')
})

test('a comment embeds a picture and links any other file', () => {
  const path = '/acme/data/web/attachments/0b9e7a52-4c1e-4f0a-9d55-2f6f6c1a7b10'

  expect(markdownFor('a [1].png', `${path}.png`)).toBe(`![a 1.png](<${path}.png>)`)
  expect(markdownFor('run.log', `${path}.log`)).toBe(`[run.log](<${path}.log>)`)
})

test('markdown shows attached files and never loads a picture from outside', () => {
  const path = '/acme/my data/attachments/0b9e7a52-4c1e-4f0a-9d55-2f6f6c1a7b10'
  const page = renderToStaticMarkup(<Markdown text={`${markdownFor('a.png', `${path}.png`)}`} />)
  const outside = renderToStaticMarkup(<Markdown text="![x](https://acme.test/x.png)" />)

  expect(page).toContain('class="attached ')
  expect(page).toContain('a.png')
  expect(outside).not.toContain('<img')
})

test('a task list has no bullet, and a file added after text starts a new block', () => {
  expect(renderToStaticMarkup(<Markdown text="- [x] done" />)).toContain('<li class="task">')
  expect(withAdded('- item', '![a](<b>)')).toBe('- item\n\n![a](<b>)\n')
})
