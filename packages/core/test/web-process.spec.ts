import { afterAll, expect, test } from 'bun:test'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { Core } from '../src/core'
import { WebProcess } from '../src/web-process'
import { CLIENT, makeFolder, makePlugin, waitUntil } from './fixtures'

const STAND_IN = `
import { appendFileSync } from 'node:fs'
const [port, dataFolder] = process.argv.slice(2)
appendFileSync(dataFolder + '/starts', process.pid + '\\n')
console.log('http://127.0.0.1:' + port + '/#key=abc')
process.stdin.once('data', line => appendFileSync(dataFolder + '/key', line))
process.stdin.on('end', () => process.exit(0)).resume()
`

const folder = makeFolder()
const webFolder = join(folder, 'web-build')
mkdirSync(webFolder, { recursive: true })
writeFileSync(join(webFolder, 'main.js'), STAND_IN)

const core = new Core(folder, join(folder, 'core.sock'))
const web = new WebProcess({
  folder: webFolder,
  port: 4000,
  dataFolder: folder,
  logPath: join(folder, 'web.log'),
  environment: { PATH: process.env.PATH ?? '' },
})

const started = (): number[] => readFileSync(join(folder, 'starts'), 'utf8').trim().split('\n').map(Number)
const linkOf = (input: object) => core.call(CLIENT, 'web.link', { ...input })
const isAlive = (id: number): boolean => {
  try {
    return process.kill(id, 0)
  } catch {
    return false
  }
}

afterAll(async () => {
  await web.stop()
  await core.stop()
})

test('answers the link once the web has said it, starts it again, and leaves nothing behind', async () => {
  core.web = web
  await expect(linkOf({})).rejects.toMatchObject({ code: 'unavailable' })

  web.start()
  await waitUntil(() => web.link() !== undefined)
  expect(await linkOf({})).toEqual({ url: 'http://127.0.0.1:4000/#key=abc' })
  expect(await linkOf({ about: 'work:acme-1' })).toEqual({
    url: 'http://127.0.0.1:4000/#key=abc&about=work%3Aacme-1',
  })

  const [first = 0] = started()
  process.kill(first, 'SIGKILL')
  await waitUntil(() => web.link() === undefined)
  await waitUntil(() => web.link() !== undefined)
  expect(started()).toHaveLength(2)

  await web.stop()
  expect(started().filter(isAlive)).toEqual([])
}, 20_000)

test('keeps what else core.json holds when the port is saved', async () => {
  mkdirSync(join(folder, 'config'), { recursive: true })
  const path = join(folder, 'config', 'core.json')
  writeFileSync(path, JSON.stringify({ secretSources: ['acme.json'], extra: true }))
  await core.call(CLIENT, 'settings.save', { plugin: 'core', values: { port: 5000 } })

  expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({
    secretSources: ['acme.json'],
    extra: true,
    web: { port: 5000 },
  })
  expect(await core.call(CLIENT, 'settings.get', { plugin: 'core' })).toMatchObject({ values: { port: 5000 } })
})

test.each(['web', 'core'])('refuses a plugin called %s', id => {
  expect(() => core.plugins.addFolder(makePlugin(folder, id, 'plugin.start()'))).toThrow('an id reserved by Forge')
})

test('hands the web its page key on stdin, where no other process can read it', async () => {
  const path = join(folder, 'key')
  await waitUntil(() => existsSync(path))
  expect(readFileSync(path, 'utf8')).toStartWith(`${web.pageKey}\n`)
})
