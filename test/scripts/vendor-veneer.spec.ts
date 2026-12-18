import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { copyVeneer } from '../../tools/vendor-veneer'

const git = (folder: string, ...argumentList: string[]) => spawnSync('git', argumentList, { cwd: folder, encoding: 'utf8' }).stdout.trim()

test('copying a Veneer tag replaces the kit, keeps its README and names the tag and commit there', () => {
  const veneer = mkdtempSync(join(tmpdir(), 'veneer-source-'))
  git(veneer, 'init', '-q')
  mkdirSync(join(veneer, 'src', 'components'), { recursive: true })
  writeFileSync(join(veneer, 'src', 'index.ts'), 'export const version = 2\n')
  writeFileSync(join(veneer, 'src', 'components', 'button.tsx'), 'export const Button = 1\n')
  git(veneer, 'add', '.')
  git(veneer, '-c', 'user.name=Sam', '-c', 'user.email=sam@example.com', 'commit', '-qm', 'Widget')
  git(veneer, 'tag', 'v2.0.0')
  const commit = git(veneer, 'rev-parse', '--short', 'HEAD')

  const kit = mkdtempSync(join(tmpdir(), 'kit-'))
  writeFileSync(join(kit, 'README.md'), 'A copy of Veneer (`src/` at tag `v1.0.0`, commit `abc1234`).\n')
  writeFileSync(join(kit, 'old.ts'), 'gone\n')

  expect(copyVeneer('v2.0.0', veneer, kit)).toBe(commit)
  expect(existsSync(join(kit, 'old.ts'))).toBe(false)
  expect(readFileSync(join(kit, 'components', 'button.tsx'), 'utf8')).toBe('export const Button = 1\n')
  expect(readFileSync(join(kit, 'README.md'), 'utf8')).toBe(`A copy of Veneer (\`src/\` at tag \`v2.0.0\`, commit \`${commit}\`).\n`)
})

test('an unknown tag fails before the kit is touched', () => {
  const veneer = mkdtempSync(join(tmpdir(), 'veneer-source-'))
  git(veneer, 'init', '-q')
  const kit = mkdtempSync(join(tmpdir(), 'kit-'))
  writeFileSync(join(kit, 'README.md'), 'readme\n')
  writeFileSync(join(kit, 'keep.ts'), 'kept\n')
  expect(() => copyVeneer('v9.9.9', veneer, kit)).toThrow('v9.9.9')
  expect(existsSync(join(kit, 'keep.ts'))).toBe(true)
})
