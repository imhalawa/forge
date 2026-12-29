import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'

import { buildMod } from '../plugins/claude-mod/build-mod'
import { buildSession } from '../plugins/claude/build-session'

const PLUGINS = resolve(import.meta.dir, '..', 'plugins')

type Part = {
  tests: string
  build: (outputFolder: string) => Promise<string> | string
}

const PARTS: Part[] = [
  { tests: join(PLUGINS, 'claude-mod', 'test', 'in-claude'), build: buildMod },
  { tests: join(PLUGINS, 'claude', 'test', 'in-claude'), build: buildSession },
]

const run = async (command: string[]): Promise<void> => {
  const program = Bun.spawn(command, { stdout: 'pipe', stderr: 'pipe' })
  const [output, complaint] = await Promise.all([
    new Response(program.stdout).text(),
    new Response(program.stderr).text(),
  ])
  if ((await program.exited) !== 0) throw new Error(`${command.join(' ')}\n${output}${complaint}`)
}

const checkPart = async ({ tests, build }: Part): Promise<void> => {
  const folder = mkdtempSync(join(tmpdir(), 'forge-claude-part-'))
  try {
    await build(folder)
    await run(['claude', 'plugin', 'validate', folder])
    for (const name of readdirSync(tests)) {
      cpSync(join(tests, name), join(folder, `${basename(name, '.ts')}.test.ts`))
    }
    await run(['claude', 'plugin', 'test', folder])
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

if (!Bun.which('claude')) {
  console.log('Skipped Claude Code checks: the claude CLI is not installed.')
  process.exit(0)
}
await Promise.all(PARTS.map(checkPart))
