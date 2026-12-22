import type { EngineInterface } from 'claude-code'

import type { Settings } from '../../types'
import { type Found, type States, stateReader, type Unmapped, withUnmapped } from './vendor-states'

const STATES_FILE = '.forge/config/states.json'
const SETTINGS_FILE = '.forge/config/settings.json'

async function statesPath($: EngineInterface): Promise<string> {
  return `${await $.env.get('HOME').catch(() => '')}/${STATES_FILE}`
}

export async function loadStates($: EngineInterface): Promise<States> {
  try { return JSON.parse(await $.fs.read(await statesPath($))) as States } catch { return {} }
}

export async function loadEditor($: EngineInterface): Promise<string | undefined> {
  try { return (JSON.parse(await $.fs.read(`${await $.env.get('HOME').catch(() => '')}/${SETTINGS_FILE}`)) as Settings).editor } catch { return undefined }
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
