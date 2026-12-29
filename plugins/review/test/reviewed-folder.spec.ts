import type { Asked, Core } from '@imhalawa/forge-sdk'
import { expect, test } from 'bun:test'

import { reviewedFolder } from '../src/adapters/reviewed-folder'
import { FOLDER } from './made-up-review'

type Options = { input?: unknown; commandId?: string }

const askedWith = (answers: Record<string, unknown>) => {
  const sent: [string, unknown][] = []
  const request = async (name: string, { input }: Options) => {
    sent.push([name, input])
    return answers[name]
  }
  const asked = { core: { request } as unknown as Core, address: `git:${FOLDER}` } as Asked
  return { asked, sent }
}

test('a folder is read and approved through what the folder plugin offers', async () => {
  const working = { folder: FOLDER, branch: 'ACME-1-widget', base: 'main' }
  const { asked, sent } = askedWith({ 'read-working-folder': working, 'read-diff': { files: [] } })
  const reviewed = await reviewedFolder(asked)

  expect(await reviewed.readBranch()).toEqual({ branch: 'ACME-1-widget', base: 'main' })
  await reviewed.readFiles()
  await reviewed.readWhole('widget.txt')
  await reviewed.allow({ 'widget.txt': 'v1' })

  expect(sent.slice(1)).toEqual([
    ['read-diff', {}],
    ['read-diff', { path: 'widget.txt', isWhole: true }],
    ['allow-commit', { versions: { 'widget.txt': 'v1' } }],
  ])
  await expect(reviewedFolder(askedWith({}).asked)).rejects.toThrow('not the root of a Git working folder')
})
