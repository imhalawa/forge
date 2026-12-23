import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'

import { referencesFor } from '../domain/rule-routing'

type Rule = {
  title: string
  text: string
}

const HOME_MARK = '~/'
const RULE_ENDING = '.md'
const REFERENCES = join('skills', 'cq-dotnet', 'references')

const builtInFolder = (): string => {
  const nextToBuild = join(import.meta.dir, REFERENCES)
  return existsSync(nextToBuild) ? nextToBuild : join(import.meta.dir, '..', '..', REFERENCES)
}

const ruleFrom = (path: string): Rule => ({
  title: basename(path, RULE_ENDING),
  text: readFileSync(path, 'utf8'),
})

const ownRulePaths = (folder: string): string[] => {
  if (!folder) return []
  const full = folder.startsWith(HOME_MARK) ? join(homedir(), folder.slice(HOME_MARK.length)) : folder
  if (!existsSync(full)) return []

  const names = readdirSync(full).filter(name => name.endsWith(RULE_ENDING))
  return names.sort().map(name => join(full, name))
}

export const rulesFor = (path: string, ownFolder: string): Rule[] | undefined => {
  const references = referencesFor(path)
  if (references.length === 0) return undefined

  const folder = builtInFolder()
  const builtIn = references.map(reference => join(folder, `${reference}${RULE_ENDING}`))
  return [...builtIn, ...ownRulePaths(ownFolder)].map(ruleFrom)
}
