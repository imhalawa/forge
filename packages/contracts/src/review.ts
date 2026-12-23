import { action, anything, event, fields, flag, list, number, oneOf, read, text } from './shapes'

const comment = fields(
  { id: text, path: text, text },
  {
    line: number,
    endLine: number,
    code: text,
    side: oneOf('old', 'new'),
    version: text,
    isSent: flag,
    isOutdated: flag,
  },
)
const file = fields(
  { path: text, state: text },
  { additions: number, deletions: number, isStaged: flag, version: text },
)

export const reviewContracts = [
  read('read-review', 'The review of one working folder.', {
    output: fields({ files: list(file), comments: list(comment) }, { isApproved: flag, base: text, branch: text }),
    timeoutSeconds: 30,
  }),
  action('change-review-comment', 'Adds, changes or deletes a comment that is not sent yet.', {
    input: fields(
      { change: oneOf('add', 'edit', 'delete') },
      {
        id: text,
        path: text,
        line: number,
        endLine: number,
        code: text,
        side: oneOf('old', 'new'),
        version: text,
        text,
      },
    ),
    output: fields({ comments: list(comment) }),
  }),
  action('send-review', 'Sends every unsent comment to the agent that built it.', {
    input: fields({}, { agent: text }),
    output: fields({ sent: number }),
  }),
  action('approve-review', 'Approves the staged change, when nothing is unsent or changed since.', {
    input: fields({ versions: { type: 'object', additionalProperties: text } }),
    output: anything,
  }),
  event('review-sent', 'Review comments were sent.', fields({ sent: number })),
  event('review-approved', 'The user approved a change.', fields({}, { branch: text })),
]
