import { oneOf } from '@imhalawa/forge-sdk/shapes'

export const state = oneOf('waiting', 'queued', 'pending', 'running', 'done', 'failed')
