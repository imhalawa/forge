import { readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

import { stylesheetProblems } from '../packages/core/src/plugins/stylesheet-checks'
import { type Names, pageProblems, webProblems } from './boundary-rules'

const FORGE = resolve(import.meta.dir, '..')

const filesIn = (pattern: string): string[] =>
  [...new Bun.Glob(pattern).scanSync(FORGE)].filter(path => !path.includes('node_modules')).sort()

const read = (path: string): string => readFileSync(join(FORGE, path), 'utf8')

const names: Names = {
  queries: filesIn('plugins/*/src/{queries,commands,events}/*.ts').map(path => basename(path, '.ts')),
  plugins: filesIn('plugins/*/manifest.json').map(path => JSON.parse(read(path)) as Names['plugins'][number]),
}

const inWeb = ['packages/web/src/**/*.{ts,tsx}', 'packages/web/page/src/**/*.{ts,tsx,css,html}']
  .flatMap(filesIn)
  .flatMap(path => webProblems(path, read(path), names))

const inViews = filesIn('plugins/*/page/**/*.{ts,tsx}').flatMap(path => pageProblems(path, read(path)))

const inStyles = filesIn('plugins/*/page/**/*.css').flatMap(path => {
  const [, plugin = ''] = path.split('/')
  return stylesheetProblems(read(path), plugin).map(problem => `${path}: has ${problem}`)
})

const problems = [...inWeb, ...inViews, ...inStyles]
console.log(problems.length ? problems.join('\n') : 'pass')
process.exit(problems.length ? 1 : 0)
