import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import type { Settings, States } from '../../types'
import type { PipelineEntry, Pipelines } from '../adapters/adapter'
import { isObject, isText } from '../scripts/json'
import { NOTIFICATIONS } from '../state/notifications'
import { Refusal } from './refusal'

const FILES = { pipelines: 'pipelines.json', states: 'states.json', settings: 'settings.json' } as const

const readFile = <Content>(folder: string, name: keyof typeof FILES): Content => {
  try {
    return JSON.parse(readFileSync(join(folder, FILES[name]), 'utf8')) as Content
  } catch (error) {
    if ((error as { code?: string }).code === 'ENOENT') return {} as Content
    throw new Refusal(`${join(folder, FILES[name])} could not be read, so nothing was changed.`, 500)
  }
}

const writeFile = (folder: string, name: keyof typeof FILES, content: object) => {
  mkdirSync(folder, { recursive: true })
  const path = join(folder, FILES[name])
  const next = `${path}.${crypto.randomUUID()}.new`
  writeFileSync(next, `${JSON.stringify(content, null, 2)}\n`)
  renameSync(next, path)
}

const isTexts = (value: unknown): boolean => isObject(value) && Object.values(value).every(isText)

const isEntry = (value: unknown): value is PipelineEntry =>
  isObject(value) && isText(value.server) && value.server !== '' && isText(value.project) && value.project !== ''
  && (value.track === undefined || isText(value.track)) && (value.note === undefined || isText(value.note)) && (value.environments === undefined || isTexts(value.environments))

const isNoPipeline = (value: unknown): boolean => isObject(value) && value.none === true && (value.note === undefined || isText(value.note))

export const readPipelines = (folder: string) => readFile<Pipelines>(folder, 'pipelines')
export const readStates = (folder: string) => readFile<States>(folder, 'states')
export const readSettings = (folder: string) => readFile<Settings>(folder, 'settings')

export const savePipeline = (folder: string, repository: unknown, pipeline: unknown) => {
  if (!isText(repository) || !repository.trim()) throw new Refusal('A pipeline needs the name of its repository.', 400)
  const { [repository]: _before, ...others } = readPipelines(folder)
  if (pipeline === null) return writeFile(folder, 'pipelines', others)
  const isValid = isNoPipeline(pipeline) || isEntry(pipeline) || (Array.isArray(pipeline) && pipeline.length > 0 && pipeline.every(isEntry))
  if (!isValid) throw new Refusal('Every pipeline needs a server and a project, and each environment a build configuration.', 400)
  writeFile(folder, 'pipelines', { ...readPipelines(folder), [repository]: pipeline as Pipelines[string] })
}

export const saveState = (folder: string, vendor: unknown, field: unknown, raw: unknown, meaning: unknown) => {
  if (!isText(vendor) || !isText(field) || !isText(raw) || !isText(meaning) || !meaning.trim()) throw new Refusal('A state needs a meaning.', 400)
  const states = readStates(folder)
  if (states[vendor]?.[field]?.[raw] === undefined) throw new Refusal(`Forge has never read ${raw} from ${vendor}.`, 404)
  writeFile(folder, 'states', { ...states, [vendor]: { ...states[vendor], [field]: { ...states[vendor]![field], [raw]: meaning.trim() } } })
}

export const saveSettings = (folder: string, editor: unknown) => {
  if (!isText(editor) || !editor.trim()) throw new Refusal('Choose an editor.', 400)
  writeFile(folder, 'settings', { ...readSettings(folder), editor: editor.trim() })
}

export const saveNotification = (folder: string, place: unknown, topic: unknown, isOn: unknown) => {
  const known = NOTIFICATIONS.find(notification => notification.topic === topic)
  const chosen = known?.places.find(name => name === place)
  if (!known || !chosen || typeof isOn !== 'boolean') throw new Refusal('Forge does not send this notification.', 400)
  const settings = readSettings(folder)
  const others = (settings.muted?.[chosen] ?? []).filter(name => name !== known.topic)
  const muted = { ...settings.muted, [chosen]: isOn ? others : [...others, known.topic] }
  writeFile(folder, 'settings', { ...settings, muted })
}
