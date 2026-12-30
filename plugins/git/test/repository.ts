import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { git } from '../src/adapters/git-program'

export const temporaryFolder = (): string => realpathSync(mkdtempSync(join(tmpdir(), 'forge-git-')))

export const write = (folder: string, path: string, text: string): void => writeFileSync(join(folder, path), text)

export const commitFile = async (folder: string, path: string, text: string): Promise<void> => {
  write(folder, path, text)
  await git(folder, ['add', '--', path])
  await git(folder, ['commit', '-m', `add ${path}`])
}

export const identify = async (folder: string): Promise<void> => {
  await git(folder, ['config', 'user.name', 'Acme'])
  await git(folder, ['config', 'user.email', 'dev@acme.example'])
  await git(folder, ['config', 'commit.gpgsign', 'false'])
  await git(folder, ['config', 'core.autocrlf', 'false'])
}

export const newRepository = async () => {
  const root = temporaryFolder()
  const remote = join(root, 'acme-api.git')
  const folder = join(root, 'acme-api')
  const dataFolder = join(root, 'data')
  mkdirSync(dataFolder)

  await git(root, ['init', '--bare', '--initial-branch=main', remote])
  await git(root, ['clone', remote, folder])
  await identify(folder)
  await git(folder, ['checkout', '-B', 'main'])
  await commitFile(folder, 'widget.txt', 'one\n')
  await git(folder, ['push', '--set-upstream', 'origin', 'main'])
  return { root, remote, folder, dataFolder }
}
