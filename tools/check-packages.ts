import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

const FORGE = resolve(import.meta.dir, '..')
const TYPES = join(homedir(), '.cache', 'forge-types')
const MODULES = join(TYPES, 'node_modules')
const COMPILER = join(MODULES, '.bin', 'tsc')
const VERSIONS = { 'typescript': '5.9.3', '@types/bun': '1.3.14' }

type Step = { name: string; command: string[] }

const run = async (command: string[], folder: string) => {
  const program = Bun.spawn(command, { cwd: folder, stdout: 'pipe', stderr: 'pipe' })
  const [output, complaint] = await Promise.all([
    new Response(program.stdout).text(),
    new Response(program.stderr).text(),
  ])
  const exitCode = await program.exited
  return { hasPassed: exitCode === 0, text: `${output}${complaint}`.trim() }
}

const installCompiler = async (): Promise<void> => {
  if (existsSync(join(MODULES, 'typescript', 'lib', 'tsc.js'))) return
  mkdirSync(TYPES, { recursive: true })
  writeFileSync(join(TYPES, 'package.json'), JSON.stringify({ private: true, devDependencies: VERSIONS }))
  const { hasPassed, text } = await run(['bun', 'install', '--force'], TYPES)
  if (!hasPassed) throw new Error(text)
}

const stepsFor = (folders: string[]): Step[] => [
  {
    name: 'Types',
    command: [COMPILER, '-p', 'tsconfig.packages.json', '--typeRoots', join(MODULES, '@types')],
  },
  { name: 'Style', command: ['bun', 'tools/check-style.ts', ...folders] },
  { name: 'Tests', command: ['bun', 'test', ...folders.map(folder => `./${folder}`)] },
]

const isAbout = (line: string, folders: string[]): boolean => folders.some(folder => line.startsWith(folder))

const report = async ({ name, command }: Step, folders: string[]): Promise<boolean> => {
  const { hasPassed, text } = await run(command, FORGE)
  const lines = text.split('\n')
  const shown = name === 'Types' ? lines.filter(line => isAbout(line, folders)) : lines
  const isFine = hasPassed || (name === 'Types' && shown.length === 0 && lines.some(line => line.includes('error TS')))

  console.log(`${isFine ? 'pass' : 'FAIL'}  ${name}`)
  if (!isFine) console.log(shown.length > 0 ? shown.join('\n') : text)
  return isFine
}

const folders = process.argv.length > 2 ? process.argv.slice(2) : ['packages', 'plugins']
await installCompiler()
const results = await Promise.all(stepsFor(folders).map(step => report(step, folders)))
process.exit(results.every(Boolean) ? 0 : 1)
