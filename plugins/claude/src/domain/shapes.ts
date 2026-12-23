import { oneOf } from '@imhalawa/forge-sdk/shapes'

export const state = oneOf('working', 'waiting', 'idle', 'gone')
