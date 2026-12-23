import { type Asked, Plugin, Problem } from '@imhalawa/forge-sdk'
import { commitStaged } from './commit'
import { approve } from './approve'
import { changeComment } from './comment'
import { isContained } from './contains'
import { readDiff } from './diff'
import { openInEditor } from './editor'
import { findFolder, folderOf } from './folder'
import { toNode } from './node'
import { pushBranch } from './push'
import { readReview } from './read'
import { rebaseOnto } from './rebase'
import { reviewedFolder } from './reviewed-folder'
import { sendComments } from './send'
import { stageFile } from './stage'
import type { Settings } from './types'
import { readWorkspace } from './workspace'
import { cleanWorktree, prepareWorktree } from './worktree'

const plugin = new Plugin<Settings>()

const reviewed = async (asked: Asked<Settings>) => {
  const folder = await folderOf(asked.address)
  return reviewedFolder(folder, asked)
}

plugin
  .offer('read-tree-node', async ({ address, settings }) => {
    const folder = await findFolder(address)
    return folder ? toNode(address, folder, settings) : undefined
  })
  .offer('read-working-folder', async ({ address, settings }) => {
    const folder = await findFolder(address)
    return folder ? readWorkspace(folder, settings) : undefined
  })
  .offer('read-diff', async ({ address, input, dataFolder }) => {
    const folder = await folderOf(address)
    return readDiff({ folder, dataFolder, base: input.base, path: input.path })
  })
  .offer('check-branch-has-commit', async ({ address, input, settings }) => {
    const folder = await folderOf(address)
    return isContained(folder, settings, input.commit, input.branch)
  })
  .offer('open-in-editor', async ({ address, input, settings }) => {
    const folder = await folderOf(address)
    return openInEditor(folder, settings.editor, input.path, input.line)
  })
  .offer('prepare-worktree', async ({ address, input, settings }) => {
    const folder = await folderOf(address)
    const { worktreeFolder } = settings
    return prepareWorktree({ folder, worktreeFolder, branch: input.branch, base: input.base })
  })
  .offer('stage-file', async ({ address, input, dataFolder }) => {
    const folder = await folderOf(address)
    const { path, version, isStaged } = input
    await stageFile({ folder, dataFolder, path, version, isStaged })
    return {}
  })
  .offer('commit-staged-files', async ({ address, input }) => {
    const folder = await folderOf(address)
    return commitStaged(folder, input.message, input.key)
  })
  .offer('rebase-branch', async ({ address, input }) => {
    const folder = await folderOf(address)
    return rebaseOnto(folder, input.onto, input.from)
  })
  .offer('push-branch', async ({ address, input, settings }) => {
    const folder = await folderOf(address)
    return pushBranch(folder, settings, input.isRebased === true)
  })
  .offer('remove-worktree', async ({ address }) => {
    const folder = await folderOf(address)
    return cleanWorktree(folder)
  })
  .offer('read-review', async asked => readReview(await reviewed(asked)))
  .offer('change-review-comment', async asked => changeComment(await reviewed(asked), asked.input))
  .offer('send-review', async asked => {
    const { actionId, input } = asked
    if (!actionId) throw new Problem('invalid-input', 'This changes something, so it needs an actionId.')
    return sendComments({ reviewed: await reviewed(asked), agent: input.agent, actionId })
  })
  .offer('approve-review', async asked => approve(await reviewed(asked), asked.input.versions))
  .start()
