import { Problem } from '@imhalawa/forge-sdk'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { onlyHunk } from '../domain/hunk'
import { diffOptions, readChanges } from './changed-files'
import { realFile } from './folder-address'
import { git, tryGit } from './git-program'
import { withIndexCopy } from './index-copy'

export type Revert = {
  folder: string
  dataFolder: string
  path: string
  version: string
  isStaged: boolean
  hunk?: string
}

const CHANGED = 'This file changed after you opened it, so nothing was reverted. Reload it first.'
const PARTLY = 'This file is partly staged. Stage or unstage all of it, then revert.'
const STAGING_CHANGED = 'What is staged in this file changed after you opened it. Reload it first.'
const SPECIAL = 'This is a link or a submodule. Revert it yourself.'
const SPECIAL_MODE = /^(index \S+|.*mode) (120000|160000)$/mu
const NO_HUNK = 'This file has no such hunk any more. Reload it first.'
const WHOLE_ONLY = 'Only a changed text file can lose one hunk. Revert the whole file instead.'
const LINE_ENDS = 'Git would rewrite every line ending of this file. Revert the whole file instead.'
const CRLF = '\r\n'
const WHOLE_CHANGE = /^(new file mode |deleted file mode |GIT binary patch)/mu
const PATCHES = 'reverted'

const writePatch = async ({ folder, dataFolder, path }: Revert): Promise<string> => {
  const patches = join(dataFolder, PATCHES)
  mkdirSync(patches, { recursive: true })
  const patch = join(patches, `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.patch`)
  const exact = ['--binary', '--full-index', '--src-prefix=a/', '--dst-prefix=b/', `--output=${patch}`]

  await withIndexCopy(folder, dataFolder, copy =>
    git(folder, [...diffOptions('HEAD', false), ...exact, '--', path], copy))
  return patch
}

const checkShown = async ({ folder, dataFolder, path, version, isStaged }: Revert): Promise<void> => {
  const files = await readChanges({ folder, dataFolder, path })
  const file = files.find(candidate => candidate.path === path)
  if (file?.version !== version) throw new Problem('changed', CHANGED)
  if (file.isStaged === undefined) throw new Problem('refused', PARTLY)
  if (file.isStaged !== isStaged) throw new Problem('changed', STAGING_CHANGED)
}

const cutDown = (patch: string, file: string, hunk?: string): void => {
  const text = readFileSync(patch, 'latin1')
  if (SPECIAL_MODE.test(text.split('\n@@ ')[0]!)) throw new Problem('refused', SPECIAL)
  if (hunk === undefined) return
  if (WHOLE_CHANGE.test(text)) throw new Problem('refused', WHOLE_ONLY)

  const only = onlyHunk(text, hunk)
  if (!only) throw new Problem('changed', NO_HUNK)
  if (!only.includes(CRLF) && readFileSync(file, 'latin1').includes(CRLF)) throw new Problem('refused', LINE_ENDS)
  writeFileSync(patch, only, 'latin1')
}

const undo = async ({ folder, isStaged }: Revert, patch: string): Promise<void> => {
  if (isStaged) await tryGit(folder, ['update-index', '-q', '--refresh'])
  const where = isStaged ? ['--index'] : []
  await git(folder, ['apply', '--reverse', '--whitespace=nowarn', ...where, patch])
}

const originalOf = (patch: string): string => patch.replace(/patch$/u, 'orig')

const discard = async (request: Revert, patch: string): Promise<void> => {
  try {
    await undo(request, patch)
  } catch (error) {
    const complaint = error instanceof Error ? error.message : String(error)
    throw new Problem('failed', `${complaint}. What was there is saved: ${patch}`)
  }
}

export const revertChange = async (request: Revert): Promise<{ patch: string; original?: string }> => {
  const file = realFile(request.folder, request.path)
  const patch = await writePatch(request)
  const original = existsSync(file) ? originalOf(patch) : undefined
  if (original) copyFileSync(file, original)

  try {
    await checkShown(request)
    cutDown(patch, file, request.hunk)
  } catch (error) {
    rmSync(patch, { force: true })
    if (original) rmSync(original, { force: true })
    throw error
  }
  await discard(request, patch)
  return { patch, original }
}
