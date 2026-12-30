import type { Shell } from '@imhalawa/forge-web/ui'

import { type Hunk, questionOf } from '../domain/revert'
import type { DiffFile } from '../domain/review'

type Change = (name: string, input: object) => Promise<boolean>

export const revertWith = (shell: Pick<Shell, 'confirm'>, change: Change) =>
  async (file: DiffFile, hunk?: Hunk) => {
    if (await shell.confirm(questionOf(file, hunk)) !== 'yes') return false

    const { path, version, isStaged } = file
    return change('revert-change', { path, version, isStaged, hunk: hunk?.range })
  }
