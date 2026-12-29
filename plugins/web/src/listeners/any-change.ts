import type { CoreEvent } from '@imhalawa/forge-sdk'

import { runningServer } from '../adapters/open-server'

export const events = [
  'change-updated',
  'deploy-updated',
  'ticket-updated',
  'run-updated',
  'question-asked',
  'tests-finished',
  'session-updated',
  'review-sent',
  'review-thread-changed',
  'review-approved',
  'notice-raised',
  'view-updated',
  'link-added',
  'link-removed',
  'plugin-updated',
]

export default ({ name, address }: CoreEvent): void => runningServer()?.tell(name, address)
