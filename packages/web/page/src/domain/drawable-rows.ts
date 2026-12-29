import type { Failure } from './failure'
import { problemsOf, type Schema } from '@imhalawa/forge-sdk/json-schema'
import { fields, list, number, text } from '@imhalawa/forge-sdk/shapes'

export const action: Schema = {
  anyOf: [fields({ label: text, command: text }), fields({ label: text, open: text })],
}

const row: Schema = fields(
  { label: text },
  {
    note: text,
    state: text,
    url: text,
    counts: list(fields({ text })),
    actions: list(action),
    people: list(fields({ name: text })),
    rows: list({ $ref: '#/$defs/row' }),
  },
)

const place: Schema = fields(
  { address: text, node: { $ref: '#/$defs/row' } },
  { children: list({ $ref: '#/$defs/place' }) },
)

const page: Schema = { ...fields({ roots: list({ $ref: '#/$defs/place' }) }), $defs: { row, place } }

export const drawingProblem = (answer: unknown): string | undefined => problemsOf(answer, page)[0]

const count: Schema = fields({ amount: number }, { text })

export const countProblem = (answer: unknown): string | undefined => problemsOf(answer, count)[0]

export const unreadable = (answer: unknown): Failure | undefined => {
  const problem = drawingProblem(answer)
  if (!problem) return undefined
  return { code: 'invalid-answer', message: `Could not display this page: a plugin sent invalid data. ${problem}` }
}
