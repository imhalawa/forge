import { sortedByFolder } from './file-groups'
import type { Summary } from './review'

export type Row = { path: string; line?: string }
export type Group = { name: string; rows: Row[] }

const TEST_PATH = /(^|\/)(tests?|__tests__|specs?)\/|\.(spec|test)\.[^./]+$|Tests?\.cs$/u

export const isTest = (path: string): boolean => TEST_PATH.test(path)

export const inReadingOrder = <File extends { path: string }>(files: File[], summary?: Summary) => {
  const sorted = sortedByFolder(files)
  if (!summary) return { files: sorted, groups: [] as Group[] }

  const left = new Map(sorted.map(file => [file.path, file]))
  const tests: Row[] = []
  const take = (rows: Row[]) => rows.filter(row => {
    if (!left.has(row.path)) return false
    if (!isTest(row.path)) return true
    tests.push(row)
    return false
  })
  const groups = summary.groups.map(({ name, files: rows }) => {
    const taken = take(rows)
    taken.forEach(row => left.delete(row.path))
    tests.forEach(row => left.delete(row.path))
    return { name, rows: taken }
  })
  const rest = [...left.values()]
  groups.push({ name: 'Not described', rows: rest.filter(file => !isTest(file.path)).map(({ path }) => ({ path })) })
  tests.push(...rest.filter(file => isTest(file.path)).map(({ path }) => ({ path })))
  const all = [...groups, { name: 'Tests', rows: tests }].filter(group => group.rows.length > 0)

  const byPath = new Map(sorted.map(file => [file.path, file]))
  return { groups: all, files: all.flatMap(group => group.rows.map(row => byPath.get(row.path)!)) }
}
