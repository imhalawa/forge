import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const FORGE = resolve(import.meta.dir, '..')
const ID = /^[a-z][a-z0-9-]*$/u

const manifest = (id: string, title: string): object => ({
  id,
  name: title,
  version: '1.0.0',
  description: `Stores lines of text for ${title}.`,
  author: { name: 'Your name' },
  icon: 'story',
  uses: { programs: [], websites: [] },
})

const project = (id: string): object => ({
  name: `@imhalawa/forge-${id}`,
  private: true,
  type: 'module',
  scripts: { build: 'forge-build-plugin', test: 'bun test', types: 'tsc -p .' },
  dependencies: { '@imhalawa/forge-sdk': 'workspace:*' },
  devDependencies: { '@imhalawa/forge-plugin-builder': 'workspace:*', '@types/bun': '1.3.14', 'typescript': '6.0.3' },
})

const QUERY = `import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'Every line, oldest first.'
export const output = fields({ lines: list(text) })
export const forAgents = true

export default async ({ core }: Asked) => {
  const kept = await core.list<string>('lines')
  return { lines: kept.map(({ value }) => value) }
}
`

const COMMAND = `import type { Asked } from '@imhalawa/forge-sdk'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

export const about = 'Adds one line.'
export const input = fields({ line: text })
export const output = fields({ line: text })

type Input = ValueOf<typeof input>

export default async ({ core, input: { line } }: Asked<object, Input>) => {
  await core.put('lines', new Date().toISOString(), line)
  return { line }
}
`

const testOf = (id: string): string => `import { expect, test } from 'bun:test'

import type { Asked } from '@imhalawa/forge-sdk'
import readLines from '../src/queries/read-${id}'

test('reads every line', async () => {
  const core = { list: async () => [{ value: 'first' }, { value: 'second' }] }
  const asked = { core } as unknown as Asked

  expect(await readLines(asked)).toEqual({ lines: ['first', 'second'] })
})
`

const glossaryOf = (title: string): string => `# ${title}

Describe the plugin in one line.

## Language

**Line**:
One piece of text you keep.
_Avoid_: Row, entry
`

const json = (value: object): string => `${JSON.stringify(value, undefined, 2)}\n`

export const createPlugin = (id: string, folder: string): void => {
  if (!ID.test(id)) {
    const rule = 'Use lowercase letters, numbers and dashes for the plugin name, such as "my-notes".'
    throw new Error(`${rule} It must start with a letter.`)
  }
  if (existsSync(folder)) throw new Error(`${folder} already exists.`)

  const title = id.charAt(0).toUpperCase() + id.slice(1).replaceAll('-', ' ')
  const files = {
    'manifest.json': json(manifest(id, title)),
    'package.json': json(project(id)),
    'tsconfig.json': json({ extends: '@imhalawa/forge-sdk/tsconfig.plugin.json', include: ['src', 'test', '*.ts'] }),
    'GLOSSARY.md': glossaryOf(title),
    [`src/queries/read-${id}.ts`]: QUERY,
    [`src/commands/add-to-${id}.ts`]: COMMAND,
    [`test/read-${id}.spec.ts`]: testOf(id),
  }
  for (const [name, text] of Object.entries(files)) {
    const path = join(folder, name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }
}

if (import.meta.main) {
  const [id = ''] = process.argv.slice(2)
  createPlugin(id, join(FORGE, 'plugins', id))
  await Bun.$`bun install`.cwd(FORGE).quiet()
  console.log(`Created plugins/${id}. Build it with: bun tools/build-plugins.ts ${id}`)
}
