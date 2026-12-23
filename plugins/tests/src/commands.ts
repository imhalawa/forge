import { resolve } from 'node:path'

const commandWord = (pattern: string): RegExp => new RegExp(`(?<=^|[\\s;&|(])${pattern}(?=\\s|$|[;&|)])`, 'u')

const GIVEN_PATH = '(?:=|\\s+)(\'[^\']+\'|"[^"]+"|[^\\s;&|)]+)'
const givenPath = (flag: string): RegExp => new RegExp(`${flag}${GIVEN_PATH}`, 'gu')

const DOTNET_REPORTER_SET = /--logger\b|--results-directory\b/u
const QUOTES = /^['"]|['"]$/gu
const HOME_PREFIX = /^~(?=\/|$)/u

type Runner = {
  name: string
  invocation: RegExp
  location: RegExp
  fallback?: string
}

const RUNNERS: readonly Runner[] = [
  {
    name: 'dotnet test',
    invocation: commandWord('dotnet\\s+test'),
    location: givenPath('--results-directory'),
    fallback: 'TestResults',
  },
  { name: 'bun test', invocation: commandWord('bun\\s+test'), location: givenPath('--reporter-outfile') },
  { name: 'vitest', invocation: commandWord('vitest(?:\\s+run)?'), location: givenPath('--outputFile(?:\\.junit)?') },
  { name: 'jest', invocation: commandWord('jest'), location: givenPath('--outputFile') },
  { name: 'pytest', invocation: commandWord('pytest'), location: givenPath('--junitxml') },
]

const runnersIn = (command: string): Runner[] => RUNNERS.filter(runner => runner.invocation.test(command))

export const runnerOf = (command: string): string | undefined => runnersIn(command)[0]?.name

const locationsOf = (runner: Runner, command: string): string[] => {
  const given = [...command.matchAll(runner.location)].map(match => match[1]!.replace(QUOTES, ''))
  if (given.length > 0) return given
  return runner.fallback && DOTNET_REPORTER_SET.test(command) ? [runner.fallback] : []
}

export const reportLocations = (command: string, folder: string, home: string): string[] => {
  const found = runnersIn(command).flatMap(runner => locationsOf(runner, command))
  return found.map(path => resolve(folder, path.replace(HOME_PREFIX, home)))
}
