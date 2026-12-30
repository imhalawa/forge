import { expect, test } from 'bun:test'
import { symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { unpackPlugin } from '../src/plugins/plugin-installer'
import { makeFolder } from './fixtures'

test('refuses a plugin zip with a symbolic link', async () => {
  const source = makeFolder()
  writeFileSync(join(source, 'real'), '')
  symlinkSync('real', join(source, 'link'))
  const zip = join(makeFolder(), 'plugin.zip')
  await Bun.$`cd ${source} && zip -qry ${zip} .`

  await expect(unpackPlugin(zip, makeFolder())).rejects.toThrow('symbolic link')
})

test('refuses a plugin zip that points outside its folder', async () => {
  const source = makeFolder()
  writeFileSync(join(source, 'evil'), '')
  const inside = makeFolder()
  const zip = join(makeFolder(), 'plugin.zip')
  await Bun.$`cd ${inside} && zip -q ${zip} ${`../${source.split('/').at(-1)}/evil`}`

  await expect(unpackPlugin(zip, makeFolder())).rejects.toThrow('points outside')
})
