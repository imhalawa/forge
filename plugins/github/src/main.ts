import { Plugin } from '@imhalawa/forge-sdk'

import { findChanges } from './contracts/find-changes'
import { findCommitsWithChange } from './contracts/find-commits-with-change'
import { mergeChange } from './contracts/merge-change'
import { openChange } from './contracts/open-change'
import { readChange } from './contracts/read-change'
import { readChangeComments } from './contracts/read-change-comments'
import { readChangeFailures } from './contracts/read-change-failures'
import { readTreeNode } from './contracts/read-tree-node'
import { updateChange } from './contracts/update-change'
import { watchPullRequests } from './jobs/watch-pull-requests'
import type { Settings } from './settings'

const WATCH_SECONDS = 30

const plugin = new Plugin<Settings>()

plugin
  .offer('read-tree-node', readTreeNode)
  .offer('read-change', readChange)
  .offer('find-changes', findChanges)
  .offer('find-commits-with-change', findCommitsWithChange)
  .offer('read-change-comments', readChangeComments)
  .offer('read-change-failures', readChangeFailures)
  .offer('open-change', openChange)
  .offer('update-change', updateChange)
  .offer('merge-change', mergeChange)
  .every(WATCH_SECONDS, watchPullRequests)
  .start()
