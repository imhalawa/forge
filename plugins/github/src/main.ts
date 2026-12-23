import { Plugin } from '../../../packages/sdk/src'
import { placeOf } from './address'
import { carriedBy } from './carried'
import { currentFacts, storedChange } from './changes'
import { readComments } from './comments'
import { failuresOf } from './failures'
import { find } from './find'
import { ghOf } from './gh'
import { merge } from './merge'
import { nodeOf } from './node'
import type { Settings } from './types'
import { watchLinked } from './watch'
import { open, update } from './write'

const WATCH_SECONDS = 30

const plugin = new Plugin<Settings>('github', '1.1.0')

plugin
  .offer('read-tree-node', async asked => {
    const stored = await storedChange(asked.core, asked.address)
    const facts = await currentFacts(asked, asked.address).catch(error => {
      if (stored) return stored.facts
      throw error
    })
    return nodeOf(facts, asked.settings.host)
  })
  .offer('read-change', asked => currentFacts(asked, asked.address))
  .offer('find-changes', ({ input, settings }) => find(ghOf(settings), input))
  .offer('find-commits-with-change', async asked => {
    const { repository, mergeCommit } = await currentFacts(asked, asked.address)
    if (!mergeCommit) return { carriedBy: [] }

    const commits = await carriedBy(asked.core, ghOf(asked.settings), { repository, mergeCommit }, asked.input.commits)
    return { carriedBy: commits }
  })
  .offer('read-change-comments', ({ address, input, settings }) => {
    const place = placeOf(address, settings.host)
    return readComments(ghOf(settings), place, input.after)
  })
  .offer('read-change-failures', async asked => {
    const facts = await currentFacts(asked, asked.address)
    return failuresOf(ghOf(asked.settings), facts)
  })
  .offer('open-change', open)
  .offer('update-change', update)
  .offer('merge-change', merge)
  .every(WATCH_SECONDS, watchLinked)
  .start()
