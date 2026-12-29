import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { layoutProblems } from './plugin-layout'

const FORGE = resolve(import.meta.dir, '..')
const LINE_LIMIT = 120
const FILE_LIMIT = 200
const VENEER = 'packages/veneer'
const SHORT_NAME = /\b(?:const|let|function)\s+[a-z]\b|[(,]\s*[a-z]\s*(?:[,)]\s*=>|\s=>)/u
const NESTED_CHOICE = /\?[^?:.]+:[^?]+\s\?\s[^?:]+:/u
const INLINE_FIELDS = /\{[^{}]*\}/gu
const QUOTED = /'[^']*'|`[^`]*`|"[^"]*"/gu

const hasTwoStatements = (line: string): boolean => {
  if (line.includes('for (')) return false
  const code = line.replace(QUOTED, '').replace(INLINE_FIELDS, '')
  return code.includes('; ')
}

const lineProblems = (line: string): string[] => {
  const problems: string[] = []
  if (line.length > LINE_LIMIT) problems.push(`longer than ${LINE_LIMIT} characters`)
  if (line.trimStart().startsWith('//')) problems.push('has a comment')
  if (SHORT_NAME.test(line)) problems.push('has a single-letter name')
  if (NESTED_CHOICE.test(line)) problems.push('has a nested ternary')
  if (hasTwoStatements(line)) problems.push('has two statements')
  return problems
}

export const styleProblems = (path: string): string[] => {
  const text = readFileSync(join(FORGE, path), 'utf8')
  const lines = text.split('\n')
  const tooLong = lines.length > FILE_LIMIT ? [`${path}: longer than ${FILE_LIMIT} lines`] : []
  const inLines = lines.flatMap((line, index) =>
    lineProblems(line).map(problem => `${path}:${index + 1}: ${problem}`),
  )
  return [...tooLong, ...inLines, ...layoutProblems(path, text)]
}

const checkedFiles = (folders: readonly string[]): string[] => {
  const glob = new Bun.Glob('**/*.{ts,tsx}')
  return folders
    .flatMap(folder => [...glob.scanSync({ cwd: join(FORGE, folder) })].map(file => join(folder, file)))
    .filter(path => !path.includes('node_modules') && !path.includes('/dist/') && !path.startsWith(VENEER))
}

if (import.meta.main) {
  const folders = process.argv.length > 2 ? process.argv.slice(2) : ['packages', 'plugins', 'tools', 'test']
  const problems = checkedFiles(folders).flatMap(styleProblems)
  console.log(problems.length ? problems.join('\n') : 'No style problems.')
  process.exit(problems.length ? 1 : 0)
}
