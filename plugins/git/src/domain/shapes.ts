import { fields, flag, list, number, oneOf, text } from '@imhalawa/forge-sdk/shapes'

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
    state: oneOf('waiting', 'working', 'answered', 'resolved'),
    replies: list(fields({ id: text, from: oneOf('you', 'agent'), text, at: number })),
    problem: text,
  },
)
