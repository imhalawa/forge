import { fields, flag, number, oneOf, text } from '@imhalawa/forge-sdk/shapes'

export const commit = fields({ commit: text })

export const comment = fields(
  { id: text, path: text, text },
  {
    line: number,
    endLine: number,
    code: text,
    side: oneOf('old', 'new'),
    version: text,
    isSent: flag,
    isOutdated: flag,
    isSuggested: flag,
  },
)
