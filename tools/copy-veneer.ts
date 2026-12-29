import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const FORGE = resolve(import.meta.dir, '..')
const KIT = join(FORGE, 'packages', 'veneer', 'src')
const README = 'README.md'
const COPIED_FROM = /`src\/` at tag `[^`]+`, commit `[^`]+`/u
const USAGE = 'Usage: bun tools/copy-veneer.ts <tag> [veneer folder]'

export const copyVeneer = async (tag: string, veneer: string, kit = KIT): Promise<string> => {
  const commit = (await Bun.$`git -C ${veneer} rev-parse --short ${`${tag}^{commit}`}`.text()).trim()
  const unpacked = mkdtempSync(join(tmpdir(), 'veneer-'))
  try {
    const archive = join(unpacked, 'veneer.tar')
    await Bun.$`git -C ${veneer} -c core.autocrlf=false archive --format=tar -o ${archive} ${tag} src`.quiet()
    await Bun.$`tar -x -f ${archive} -C ${unpacked}`.quiet()

    const readme = readFileSync(join(kit, README), 'utf8')
    const replaced = readdirSync(kit).filter(name => name !== README)
    for (const name of replaced) rmSync(join(kit, name), { recursive: true, force: true })
    cpSync(join(unpacked, 'src'), kit, { recursive: true })
    writeFileSync(join(kit, README), readme.replace(COPIED_FROM, `\`src/\` at tag \`${tag}\`, commit \`${commit}\``))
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
  const commit = await copyVeneer(tag, veneer)
  console.log(`Copied Veneer ${tag} (${commit}). Next, run: bun run check`)
}
