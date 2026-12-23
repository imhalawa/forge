import { anything, fields, number, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'A session used a tool.'
export const output = fields(
  { tool: text },
  { input: anything, folder: text, output: text, startedAt: number },
)
