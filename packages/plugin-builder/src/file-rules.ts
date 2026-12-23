import { catalog, COMMAND_SECONDS } from '@imhalawa/forge-catalog'
import type { Definition } from '@imhalawa/forge-sdk/definition'
import type { Folder, PluginFile } from './plugin-files'

type Described = Pick<Definition, 'about' | 'input' | 'output' | 'timeoutSeconds'>
type Kind = Definition['kind']

const KINDS: Partial<Record<Folder, Kind>> = { queries: 'query', commands: 'command', events: 'event' }
const FOLDERS: Record<Kind, Folder> = { query: 'queries', command: 'commands', event: 'events' }
const MOMENTS: readonly unknown[] = ['start', 'stop']

export const knownDefinition = (name: string): Definition | undefined =>
  catalog.find(definition => definition.name === name)

export const isDefined = ({ folder }: PluginFile): boolean => KINDS[folder] !== undefined

export const ownDefinition = ({ folder, name, exported }: PluginFile): Definition | undefined => {
  const kind = KINDS[folder]
  if (!kind || knownDefinition(name)) return undefined

  const { about, input, output, timeoutSeconds } = exported as Described
  const seconds = timeoutSeconds ?? (kind === 'command' ? COMMAND_SECONDS : undefined)
  return { name, kind, about, input, output, timeoutSeconds: seconds }
}

const nameProblem = ({ folder, name, exported }: PluginFile): string | undefined => {
  const kind = KINDS[folder]
  if (!kind) return undefined

  const known = knownDefinition(name)
  if (!known && !exported.about) return `Forge knows no ${kind} ${name}. Correct the name, or describe it with "about"`
  if (!known) return undefined
  if (known.kind !== kind) return `${name} is known as a ${known.kind}, so it belongs in ${FOLDERS[known.kind]}`
  return exported.about ? `Forge already describes ${name}. Pick another name, or remove "about"` : undefined
}

const defaultProblem = ({ folder, exported }: PluginFile): string | undefined => {
  if (folder === 'events' || typeof exported.default === 'function') return undefined
  return 'needs a function as its default export'
}

const jobProblem = ({ folder, exported }: PluginFile): string | undefined => {
  if (folder !== 'jobs') return undefined
  const isRepeated = typeof exported.everySeconds === 'number' && exported.everySeconds > 0
  const isAtMoment = MOMENTS.includes(exported.when)
  return isRepeated === isAtMoment ? 'needs either "everySeconds", or "when" with "start" or "stop"' : undefined
}

export const heardEvents = ({ name, exported }: PluginFile): string[] =>
  (exported.events as string[] | undefined) ?? [name]

export const fileProblems = (file: PluginFile): string[] => {
  const problems = [nameProblem(file), defaultProblem(file), jobProblem(file)]
  return problems.filter(problem => problem !== undefined).map(problem => `${file.path}: ${problem}`)
}
