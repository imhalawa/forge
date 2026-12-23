import { Plugin } from '@imhalawa/forge-sdk'

import { approveReview } from './contracts/approve-review'
import { changeReviewComment } from './contracts/change-review-comment'
import { checkBranchHasCommit } from './contracts/check-branch-has-commit'
import { commitStagedFiles } from './contracts/commit-staged-files'
import { openInEditor } from './contracts/open-in-editor'
import { prepareWorktree } from './contracts/prepare-worktree'
import { pushBranch } from './contracts/push-branch'
import { readDiff } from './contracts/read-diff'
import { readReview } from './contracts/read-review'
import { readTreeNode } from './contracts/read-tree-node'
import { readWorkingFolder } from './contracts/read-working-folder'
import { rebaseBranch } from './contracts/rebase-branch'
import { removeWorktree } from './contracts/remove-worktree'
import { sendReview } from './contracts/send-review'
import { stageFile } from './contracts/stage-file'
import type { Settings } from './settings'

const plugin = new Plugin<Settings>()

plugin
  .offer('read-tree-node', readTreeNode)
  .offer('read-working-folder', readWorkingFolder)
  .offer('read-diff', readDiff)
  .offer('check-branch-has-commit', checkBranchHasCommit)
  .offer('open-in-editor', openInEditor)
  .offer('prepare-worktree', prepareWorktree)
  .offer('stage-file', stageFile)
  .offer('commit-staged-files', commitStagedFiles)
  .offer('rebase-branch', rebaseBranch)
  .offer('push-branch', pushBranch)
  .offer('remove-worktree', removeWorktree)
  .offer('read-review', readReview)
  .offer('change-review-comment', changeReviewComment)
  .offer('send-review', sendReview)
  .offer('approve-review', approveReview)
  .start()
