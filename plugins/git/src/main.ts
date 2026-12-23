import { Plugin } from '../../../packages/sdk/src'
import { commitStaged } from './commit'
import { isContained } from './contains'
import { readDiff } from './diff'
import { openInEditor } from './editor'
import { findFolder, folderOf } from './folder'
import { toNode } from './node'
import { pushBranch } from './push'
import { rebaseOnto } from './rebase'
import { stageFile } from './stage'
import type { Settings } from './types'
import { readWorkspace } from './workspace'
import { cleanWorktree, prepareWorktree } from './worktree'

const plugin = new Plugin<Settings>('git', '1.1.0')

plugin
  .offer('tree.node@1', async ({ address, settings }) => {
    const folder = await findFolder(address)
    return folder ? toNode(address, folder, settings) : undefined
  })
  .offer('code.workspace@1', async ({ address, settings }) => {
    const folder = await findFolder(address)
    return folder ? readWorkspace(folder, settings) : undefined
  })
  .offer('code.diff@1', async ({ address, input, dataFolder }) => {
    const folder = await folderOf(address)
    return readDiff({ folder, dataFolder, base: input.base, path: input.path })
  })
  .offer('code.contains@1', async ({ address, input, settings }) => {
    const folder = await folderOf(address)
    return isContained(folder, settings, input.commit, input.branch)
  })
  .offer('code.open@1', async ({ address, input, settings }) => {
    const folder = await folderOf(address)
    return openInEditor(folder, settings.editor, input.path, input.line)
  })
  .offer('code.prepare@1', async ({ address, input, settings }) => {
    const folder = await folderOf(address)
    const { worktreeFolder } = settings
    return prepareWorktree({ folder, worktreeFolder, branch: input.branch, base: input.base })
  })
  .offer('code.stage@1', async ({ address, input, dataFolder }) => {
    const folder = await folderOf(address)
    const { path, version, isStaged } = input
    await stageFile({ folder, dataFolder, path, version, isStaged })
    return {}
  })
  .offer('code.commit@1', async ({ address, input }) => {
    const folder = await folderOf(address)
    return commitStaged(folder, input.message, input.key)
  })
  .offer('code.rebase@1', async ({ address, input }) => {
    const folder = await folderOf(address)
    return rebaseOnto(folder, input.onto, input.from)
  })
  .offer('code.push@1', async ({ address, input, settings }) => {
    const folder = await folderOf(address)
    return pushBranch(folder, settings, input.isRebased === true)
  })
  .offer('code.clean@1', async ({ address }) => {
    const folder = await folderOf(address)
    return cleanWorktree(folder)
  })
  .start()
