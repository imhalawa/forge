import { expect, test } from 'bun:test'
import { join } from 'node:path'

import { buildPlugin } from '../../plugin-builder/src/build-plugin'
import { describePlugin } from '../../plugin-builder/src/describe-plugin'
import { readPlugin } from '../src/plugins/manifest'
import { problemsOfPlugin } from '../src/plugins/manifest-checks'
import { makeFolder } from './fixtures'

const SAMPLE = join(import.meta.dir, 'sample-plugin')

test('the sample plugin can be built and added', async () => {
  const output = join(makeFolder(), 'notes')
  await describePlugin(SAMPLE)
  await buildPlugin(SAMPLE, output)

  expect(problemsOfPlugin(readPlugin(output))).toEqual([])
})
