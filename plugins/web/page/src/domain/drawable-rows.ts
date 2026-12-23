import { problemsOf, type Schema } from '@imhalawa/forge-sdk/json-schema'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

const row: Schema = fields(
  { label: text },
  {
    note: text,
    state: text,
    url: text,
    counts: list(fields({ text })),
    actions: list(fields({ label: text, request: text })),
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
