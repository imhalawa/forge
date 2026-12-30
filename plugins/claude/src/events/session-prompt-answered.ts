import { fields, list, oneOf, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'You answered a prompt of an agent session from the web page.'
export const output = fields({ text }, { show: list(oneOf('activity', 'toast', 'news')) })
