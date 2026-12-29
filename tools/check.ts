import { dirname, join, resolve } from 'node:path'

import { installPackages } from './install-packages'

const FORGE = resolve(import.meta.dir, '..')
const COMPILER = join(FORGE, 'node_modules', '.bin', 'tsc')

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

const pageTypes = (): Step[] =>
  [...new Bun.Glob('{packages,plugins}/*/page/tsconfig.json').scanSync(FORGE)]
    .sort()
    .map(path => ({ name: `Page types ${dirname(path)}`, command: [COMPILER, '-p', dirname(path)] }))
const CLAUDE_PARTS: Step = { name: 'Claude Code plugins', command: ['bun', 'tools/check-claude-parts.ts'] }

const BOUNDARIES: Step = { name: 'Boundaries', command: ['bun', 'tools/check-boundaries.ts'] }

const stepsFor = (folders: string[]): Step[] => [
  { name: 'Types', command: [COMPILER, '-p', 'tsconfig.json'] },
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

const folders = process.argv.length > 2 ? process.argv.slice(2) : ['packages', 'plugins', 'tools', 'test']
await installPackages()
const steps = [...stepsFor(folders), ...pageTypes(), CLAUDE_PARTS, BOUNDARIES]
const results = await Promise.all(steps.map(step => report(step, folders)))
process.exit(results.every(Boolean) ? 0 : 1)
