import type { Definition } from '@imhalawa/forge-sdk/definition'
import type { Folder, PluginFile } from './plugin-files'

type Described = Pick<Definition, 'about' | 'input' | 'output' | 'timeoutSeconds' | 'pageOnly'>
type Kind = Definition['kind']

const KINDS: Partial<Record<Folder, Kind>> = { queries: 'query', commands: 'command', events: 'event' }
const COMMAND_SECONDS = 60
const MOMENTS: readonly unknown[] = ['start', 'stop']

export const definitionOf = ({ folder, name, exported }: PluginFile): Definition | undefined => {
  const kind = KINDS[folder]
  if (!kind) return undefined

  const { about, input, output, timeoutSeconds, pageOnly } = exported as Described
  const seconds = timeoutSeconds ?? (kind === 'command' ? COMMAND_SECONDS : undefined)
  return { name, kind, about, input, output, timeoutSeconds: seconds, pageOnly }
}

const aboutProblem = ({ folder, exported }: PluginFile): string | undefined => {
  if (!KINDS[folder] || exported.about) return undefined
  return 'needs an "about" export that describes it'
}

const defaultProblem = ({ folder, exported }: PluginFile): string | undefined => {
  if (folder === 'events' || typeof exported.default === 'function') return undefined
  return 'needs a function as its default export'
}

const jobProblem = ({ folder, exported }: PluginFile): string | undefined => {
  if (folder !== 'jobs') return undefined
  const isRepeated = typeof exported.everySeconds === 'number' && exported.everySeconds > 0
  const isAtMoment = MOMENTS.includes(exported.when)
  return isRepeated === isAtMoment ? 'needs either "everySeconds" or "when" ("start" or "stop"), not both' : undefined
}

export const heardEvents = ({ name, exported }: PluginFile): string[] =>
  (exported.events as string[] | undefined) ?? [name]

export const fileProblems = (file: PluginFile): string[] => {
  const problems = [aboutProblem(file), defaultProblem(file), jobProblem(file)]
  return problems.filter(problem => problem !== undefined).map(problem => `${file.path}: ${problem}`)
}
