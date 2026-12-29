import { expect, test } from 'bun:test'

import { reviewRequest } from '../src/domain/review-request'

test('asks for the chosen review skill', () => {
  expect(reviewRequest('git:/acme-api', 'widget', 'main', 'code-review')).toContain('Use the "code-review" skill')
  expect(reviewRequest('git:/acme-api', 'widget')).not.toContain('skill')
})
