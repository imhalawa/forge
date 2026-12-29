import { expect, test } from 'bun:test'
import type { Shell } from '@imhalawa/forge-web/ui'

import { useApprove } from '../page/src/hooks/use-approve'

const asked = async (unchecked: number): Promise<string> => {
  let text = ''
  const shell = { confirm: async (question: { text: string }) => void (text = question.text) }
  await useApprove(shell as unknown as Shell, async () => true)([], [], unchecked)
  return text
}

test('the approval question says how many suggestions are unchecked', async () => {
  expect(await asked(2)).toContain('2 suggested comments are not checked.')
  expect(await asked(1)).toContain('1 suggested comment is not checked.')
  expect(await asked(0)).not.toContain('suggested')
})
