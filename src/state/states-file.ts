import type { EngineInterface } from 'claude-code'

import { type Found, type States, stateReader, type Unmapped, withUnmapped } from './vendor-states'

const STATES_FILE = '.forge/config/states.json'

async function statesPath($: EngineInterface): Promise<string> {
  return `${await $.env.get('HOME').catch(() => '')}/${STATES_FILE}`
}

export async function loadStates($: EngineInterface): Promise<States> {
  try { return JSON.parse(await $.fs.read(await statesPath($))) as States } catch { return {} }
}

const unseen: Found[] = []

export const noteUnmapped: Unmapped = (vendor, field, raw) => { unseen.push({ vendor, field, raw }) }

export async function writeStates($: EngineInterface, found: readonly Found[] = []): Promise<States> {
  const before = await loadStates($)
  const after = withUnmapped(before, [...found, ...unseen.splice(0)])
  if (after !== before) await $.fs.write(await statesPath($), `${JSON.stringify(after, null, 2)}\n`)
  return after
}

export async function readerOf($: EngineInterface) {
  return stateReader(await loadStates($), noteUnmapped)
}
