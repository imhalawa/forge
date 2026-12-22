import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const FORGE = resolve(import.meta.dir, '..')
const BUN_TYPES = join(tmpdir(), 'forge-check')

const scriptTypesCommand = (): string[] => {
  const types = join(BUN_TYPES, 'node_modules', '@types')
  if (!existsSync(join(types, 'bun'))) {
    mkdirSync(BUN_TYPES, { recursive: true })
    spawnSync('bun', ['init', '-y'], { cwd: BUN_TYPES })
    spawnSync('bun', ['add', '--dev', 'typescript', '@types/bun'], { cwd: BUN_TYPES })
  }
  return [join(BUN_TYPES, 'node_modules', '.bin', 'tsc'), '-p', 'tsconfig.scripts.json', '--typeRoots', types]
}

const webTypesCommand = (): string[] => {
  if (!existsSync(join(FORGE, 'web', 'node_modules'))) spawnSync('bun', ['install', '--frozen-lockfile'], { cwd: join(FORGE, 'web') })
  return [join(FORGE, 'web', 'node_modules', '.bin', 'tsc'), '-p', 'web']
}

const STEPS: { name: string; command: () => string[] }[] = [
  { name: 'Hooks types', command: () => ['bunx', 'tsc', '--noEmit', '-p', '.'] },
  { name: 'Scripts types', command: scriptTypesCommand },
  { name: 'Web types', command: webTypesCommand },
  { name: 'Web build', command: () => ['bun', 'tools/build-web.ts', mkdtempSync(join(tmpdir(), 'forge-web-build-'))] },
  { name: 'Plugin tests', command: () => ['claude', 'plugin', 'test', '.'] },
  { name: 'Scripts tests', command: () => ['bun', 'test', 'test/scripts', 'test/server'] },
  { name: 'Plugin manifest', command: () => ['claude', 'plugin', 'validate', '.'] },
]

export const check = (folder = FORGE): boolean => {
  for (const step of STEPS) {
    const [program, ...argumentList] = step.command()
    const run = spawnSync(program!, argumentList, { cwd: folder, encoding: 'utf8' })
    const passed = run.status === 0
    console.log(`${passed ? 'pass' : 'FAIL'}  ${step.name}`)
    if (!passed) {
      console.log(`${run.stdout}${run.stderr}`.trim().split('\n').slice(-30).join('\n'))
      return false
    }
  }
  return true
}

if (import.meta.main) process.exit(check(process.argv[2] ?? FORGE) ? 0 : 1)
