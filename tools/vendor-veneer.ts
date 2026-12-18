import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { check } from './check'

const FORGE = resolve(import.meta.dir, '..')
const KIT = join(FORGE, 'src', 'kit')
const COPIED_FROM = /`src\/` at tag `[^`]+`, commit `[^`]+`/
const USAGE = 'Usage: bun tools/vendor-veneer.ts <tag> [veneer folder]'

const git = (folder: string, argumentList: string[]): string => {
  const run = spawnSync('git', argumentList, { cwd: folder, encoding: 'utf8' })
  if (run.status !== 0) throw new Error(`git ${argumentList.join(' ')}: ${run.stderr.trim()}`)
  return run.stdout.trim()
}

export const copyVeneer = (tag: string, veneer: string, kit = KIT): string => {
  const commit = git(veneer, ['rev-parse', '--short', `${tag}^{commit}`])
  const unpacked = mkdtempSync(join(tmpdir(), 'veneer-'))
  try {
    const archive = spawnSync('git', ['-c', 'core.autocrlf=false', 'archive', '--format=tar', tag, 'src'], { cwd: veneer })
    if (archive.status !== 0) throw new Error(`git archive ${tag}: ${archive.stderr.toString().trim()}`)
    const unpack = spawnSync('tar', ['-x', '-C', unpacked], { input: archive.stdout })
    if (unpack.status !== 0) throw new Error(`tar: ${unpack.stderr.toString().trim()}`)
    const readme = readFileSync(join(kit, 'README.md'), 'utf8')
    for (const entry of readdirSync(kit)) if (entry !== 'README.md') rmSync(join(kit, entry), { recursive: true, force: true })
    cpSync(join(unpacked, 'src'), kit, { recursive: true })
    writeFileSync(join(kit, 'README.md'), readme.replace(COPIED_FROM, `\`src/\` at tag \`${tag}\`, commit \`${commit}\``))
  } finally {
    rmSync(unpacked, { recursive: true, force: true })
  }
  return commit
}

if (import.meta.main) {
  const [tag, veneer = resolve(FORGE, '..', 'veneer')] = process.argv.slice(2)
  if (!tag) {
    console.error(USAGE)
    process.exit(2)
  }
  const commit = copyVeneer(tag, veneer)
  console.log(`Copied Veneer ${tag} (${commit}) into src/kit`)
  process.exit(check() ? 0 : 1)
}
