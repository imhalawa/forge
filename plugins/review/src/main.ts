import { Plugin, Problem } from '../../../packages/sdk/src'
import { approve } from './approve'
import { folderOf } from './code'
import { changeComment } from './comment'
import { toNode } from './node'
import { readReview } from './read'
import { sendComments } from './send'

const plugin = new Plugin('review', '1.1.0')

const required = (actionId?: string): string => {
  if (actionId) return actionId
  throw new Problem('invalid-input', 'This changes something, so it needs an actionId.')
}

plugin
  .offer('read-tree-node', ({ address, core }) => toNode(core, folderOf(address)))
  .offer('read-review', ({ address, core }) => readReview(core, folderOf(address)))
  .offer('change-review-comment', ({ address, input, core }) => changeComment(core, folderOf(address), input))
  .offer('send-review', ({ address, input, core, actionId }) =>
    sendComments({ core, folder: folderOf(address), agent: input.agent, actionId: required(actionId) }),
  )
  .offer('approve-review', ({ address, input, core, actionId }) =>
    approve({ core, folder: folderOf(address), versions: input.versions, actionId: required(actionId) }),
  )
  .start()
