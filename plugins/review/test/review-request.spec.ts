import { expect, test } from 'bun:test'

import { reviewPrompt } from '../src/domain/review-prompt'

import { reviewRequest } from '../src/domain/review-request'

test('asks for the chosen review skill', () => {
  expect(reviewRequest('git:/acme-api', 'widget', 'main', 'code-review')).toContain('Use the "code-review" skill')
  expect(reviewRequest('git:/acme-api', 'widget')).not.toContain('skill')
})

test('the agent is told to read what is attached', () => {
  const comment = { id: '1', path: 'widget.txt', text: '![shot](</acme/attachments/a.png>)' }

  expect(reviewPrompt('/acme/acme-api', 'main', [comment])).toContain('is a path on this machine')
  expect(reviewPrompt('/acme/acme-api', 'main', [{ ...comment, text: 'plain' }])).not.toContain('on this machine')
})
