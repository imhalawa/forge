import { afterEach, beforeEach, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { BINARY, NO_CHANGES, ONLY_STAGED, readDiff, readFiles, type RunGit, toggleStaged, TOO_LARGE } from '../../src/adapters/git/worktree-diff'

let folder: string
let worktree: string
let copy: string

const run: RunGit = async (argv, init) => {
  const result = Bun.spawnSync(argv, { env: { ...process.env, ...init?.env } })
  return { exitCode: result.exitCode ?? 1, stdout: result.stdout.toString(), stderr: result.stderr.toString() }
}
const git = (...argv: string[]) => Bun.spawnSync(['git', '-C', worktree, ...argv]).stdout.toString()
const write = (path: string, text: string) => {
  mkdirSync(dirname(join(worktree, path)), { recursive: true })
  writeFileSync(join(worktree, path), text)
}
const fileAt = async (path: string) => (await readFiles(run, worktree, copy)).find(file => file.path === path)
const diffOf = async (path: string) => readDiff(run, worktree, copy, await fileAt(path))

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'forge-diff-'))
  worktree = join(folder, 'acme-api')
  copy = join(folder, 'copy.index')
  mkdirSync(worktree)
  git('init', '-q')
  git('config', 'user.email', 'sam@example.com')
  git('config', 'user.name', 'Sam')
  write('cart.ts', 'one\ntwo\n')
  write('basket.ts', 'old\n')
  git('add', '-A')
  git('commit', '-qm', 'base')
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

test('lists changed, deleted, untracked and oddly named files with their counts', async () => {
  write('cart.ts', 'one\n2\n3\n')
  rmSync(join(worktree, 'basket.ts'))
  write('new folder/né [w].ts', 'a\nb\n')
  expect(await readFiles(run, worktree, copy)).toEqual([
    { path: 'basket.ts', status: 'deleted', staged: 'none', additions: 0, deletions: 1 },
    { path: 'cart.ts', status: 'modified', staged: 'none', additions: 2, deletions: 1 },
    { path: 'new folder/né [w].ts', status: 'added', staged: 'none', additions: 2, deletions: 0 },
  ])
  expect((await diffOf('new folder/né [w].ts')).diff).toContain('+a\n+b')
  expect((await diffOf('cart.ts')).diff).toContain('-two\n+2\n+3')
})

test.skipIf(process.platform === 'win32')('a name that git would read as a pattern or quote is one plain file', async () => {
  for (const path of [':(top)s.ts', 'say "hi".ts', '*.ts']) {
    write(path, 'a\n')
    expect((await diffOf(path)).diff).toContain('+a')
    await toggleStaged(run, worktree, (await fileAt(path))!)
    expect((await readFiles(run, worktree, copy)).filter(file => file.staged === 'all').map(file => file.path)).toContain(path)
  }
})

test('reading leaves the staged state of the worktree alone', async () => {
  write('new.ts', 'a\n')
  const before = git('status', '--porcelain')
  await diffOf('new.ts')
  expect(git('status', '--porcelain')).toBe(before)
})

test('stages and unstages one whole file, a deleted one too', async () => {
  write('cart.ts', 'changed\n')
  write('new.ts', 'a\n')
  rmSync(join(worktree, 'basket.ts'))
  for (const path of ['cart.ts', 'new.ts', 'basket.ts']) await toggleStaged(run, worktree, (await fileAt(path))!)
  expect((await readFiles(run, worktree, copy)).map(file => file.staged)).toEqual(['all', 'all', 'all'])
  await toggleStaged(run, worktree, (await fileAt('cart.ts'))!)
  expect(git('status', '--porcelain')).toBe('D  basket.ts\n M cart.ts\nA  new.ts\n')
})

test('a file changed after it was staged is partly staged, and staging it again takes the rest', async () => {
  write('cart.ts', 'first\n')
  git('add', 'cart.ts')
  write('cart.ts', 'second\n')
  const file = (await fileAt('cart.ts'))!
  expect(file.staged).toBe('part')
  await toggleStaged(run, worktree, file)
  expect((await fileAt('cart.ts'))!.staged).toBe('all')
})

test('says why a file shows no lines', async () => {
  writeFileSync(join(worktree, 'logo.bin'), new Uint8Array([0, 1, 2]))
  write('large.ts', 'const value = 1\n'.repeat(6000))
  write('cart.ts', 'other\n')
  git('add', 'cart.ts')
  write('cart.ts', 'one\ntwo\n')
  expect((await diffOf('logo.bin')).note).toBe(BINARY)
  expect((await diffOf('large.ts')).note).toBe(TOO_LARGE)
  expect((await diffOf('cart.ts')).note).toBe(ONLY_STAGED)
  expect((await diffOf('basket.ts')).note).toBe(NO_CHANGES)
})

test('a git failure is an error with what git said', () =>
  expect(readFiles(run, join(folder, 'missing'), copy)).rejects.toThrow('cannot change to'))
