import { expect, test } from 'bun:test'

import { readDiff } from '../src/adapters/diff-reader'
import * as command from '../src/commands/revert-change'
import { newRepository, write } from './repository'

type Published = {
  name: string
  data?: { text?: string }
}

test('the command is for the page alone, and tells where the discarded change was saved', async () => {
  const { folder, dataFolder } = await newRepository()
  write(folder, 'widget.txt', 'two\n')
  const { files } = await readDiff({ folder, dataFolder })
  const published: Published[] = []
  const publish = async (event: Published) => published.push(event)
  const core = { publish, changed: async () => 0 }
  const input = { path: 'widget.txt', version: files[0]!.version, isStaged: false }

  const asked = { address: `git:${folder}`, input, core, dataFolder, settings: {} }
  const { patch } = await command.default(asked as never)

  expect(command.pageOnly).toBe(true)
  expect('forAgents' in command).toBe(false)
  expect(published.map(event => event.name)).toEqual(['change-reverted'])
  expect(published[0]!.data!.text).toContain(`git -C "${folder}" apply "${patch}"`)
  expect(published[0]!.data!.text).toContain(patch.replace('.patch', '.orig'))
})
