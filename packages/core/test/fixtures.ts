import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import type { Caller, Core } from '../src/core'

const SDK = resolve(import.meta.dir, '..', '..', 'sdk', 'src')
const WAIT_STEPS = 100
const WAIT_MILLISECONDS = 50

export const CLIENT: Caller = { id: 'client-test', isClient: true }

export const CONTRACTS = [
  {
    id: 'read-note',
    kind: 'read',
    about: 'One note.',
    output: { type: 'object', required: ['text'], properties: { text: { type: 'string' } } },
    timeoutSeconds: 1,
  },
  {
    id: 'write-note',
    kind: 'action',
    about: 'Writes one note.',
    input: { type: 'object', required: ['text'], properties: { text: { type: 'string' } } },
    timeoutSeconds: 1,
  },
  { id: 'note-updated', kind: 'event', about: 'A note changed.', output: { type: 'object' } },
]

export const makeFolder = (): string => mkdtempSync(join(tmpdir(), 'forge-core-'))

type Extra = { settings?: object; [field: string]: unknown }

export const makePlugin = (folder: string, id: string, body: string, extra: Extra = {}): string => {
  const path = join(folder, id)
  const { settings, ...fields } = extra
  const manifest = {
    id,
    name: id,
    version: '1.0.0',
    description: `The ${id} plugin.`,
    author: { name: 'Acme' },
    icon: 'story',
    minForgeVersion: '1.1.0',
    uses: { programs: [], websites: [] },
    run: ['bun', 'main.ts'],
    offers: ['read-note', 'write-note'],
    sends: ['note-updated'],
    ...fields,
  }
  const source = `import { Plugin, Problem } from '${SDK}'\nconst plugin = new Plugin('${id}', '1.0.0')\n${body}`

  mkdirSync(path, { recursive: true })
  writeFileSync(join(path, 'manifest.json'), JSON.stringify(manifest))
  if (settings) writeFileSync(join(path, 'settings.schema.json'), JSON.stringify(settings))
  writeFileSync(join(path, 'contracts.json'), JSON.stringify(CONTRACTS))
  writeFileSync(join(path, 'main.ts'), source)
  return path
}

export const waitUntil = async (isTrue: () => boolean): Promise<void> => {
  for (let step = 0; step < WAIT_STEPS; step += 1) {
    if (isTrue()) return
    await Bun.sleep(WAIT_MILLISECONDS)
  }
  throw new Error('It did not happen in time.')
}

export const waitForPlugins = (core: Core): Promise<void> =>
  waitUntil(() => core.plugins.all().every(({ state }) => state === 'running'))
