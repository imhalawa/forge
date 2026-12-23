import { type Core, Problem } from '@imhalawa/forge-sdk'
import { homedir } from 'node:os'
import { isAbsolute, resolve } from 'node:path'

import { reportsAt } from '../adapters/result-files'
import { type OutcomeWords, parseResults } from '../domain/result-file'
import type { TestCase } from '../domain/test-results'
import { reportLocations, runnerOf } from '../domain/test-runner'
import { keepResults, readResults } from './test-results'

export type Run = {
  folder: string
  file?: string
  command?: string
  output?: string
  startedAt?: number
}

const RECENT_MILLISECONDS = 600_000

export const casesOf = (run: Run, previousAt: number, words: OutcomeWords): TestCase[] => {
  const { folder, file, command, output, startedAt } = run
  const since = Math.max(previousAt, startedAt ?? Date.now() - RECENT_MILLISECONDS)

  const given = file ? reportsAt([resolve(folder, file)], 0) : []
  const written = command ? reportsAt(reportLocations(command, folder, homedir()), since) : []
  const fromFiles = [...given, ...written].flatMap(text => parseResults(text, words))

  if (fromFiles.length > 0) return fromFiles
  return parseResults(output ?? '', words)
}

export const recordRun = async (core: Core, run: Run, words: OutcomeWords) => {
  if (!isAbsolute(run.folder)) throw new Problem('invalid-input', 'Name the folder by its full path.')

  const folder = resolve(run.folder)
  const previous = await readResults(core, folder)
  const cases = casesOf({ ...run, folder }, previous?.at ?? 0, words)
  if (cases.length === 0) return undefined

  const runner = run.command ? runnerOf(run.command) : undefined
  return keepResults(core, folder, cases, runner)
}
