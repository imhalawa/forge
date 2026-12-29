import { list, oneOf } from '@imhalawa/forge-sdk/shapes'

import { question } from '../domain/shapes'

export const about = 'A question is waiting for the user.'
export const output = {
  ...question,
  properties: { ...question.properties, show: list(oneOf('activity', 'toast', 'news')), kind: oneOf('question') },
}
