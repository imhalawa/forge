import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { logProblem } from '@imhalawa/forge-sdk'
import { isFor, parseRule, type Rule } from '../domain/rule'

const RULE_FILES = new Bun.Glob('**/*.md')
const ENDING = '.md'

const readRule = (folder: string, name: string): Rule | undefined => {
  const path = join(folder, name)
  try {
    return parseRule(name.slice(0, -ENDING.length), readFileSync(path, 'utf8'))
  } catch (error) {
    logProblem(new Error(`Could not read the rule file ${path}: ${(error as Error).message}`))
    return undefined
  }
}

export const rulesFor = (file: string, folder: string): Rule[] => {
  if (!existsSync(folder)) return []

  const names = [...RULE_FILES.scanSync({ cwd: folder, followSymlinks: true })].sort()
  const rules = names.map(name => readRule(folder, name)).filter(rule => rule !== undefined)
  return rules.filter(rule => isFor(rule, file))
}
