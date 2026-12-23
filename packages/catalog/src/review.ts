import { anything, command, event, fields, flag, list, mapOf, number, oneOf, query, text } from './shapes'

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

export const reviewDefinitions = [
  query('read-review', 'The review of one working folder.', {
    output: fields({ files: list(file), comments: list(comment) }, { isApproved: flag, base: text, branch: text }),
    timeoutSeconds: 30,
  }),
  command('change-review-comment', 'Adds, changes or deletes a comment that is not sent yet.', {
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
  command('send-review', 'Sends every unsent comment to the agent that built it.', {
    input: fields({}, { agent: text }),
    output: fields({ sent: number }),
  }),
  command('approve-review', 'Approves the staged change, when nothing is unsent or changed since.', {
    input: fields({ versions: mapOf(text) }),
    output: anything,
  }),
  event('review-sent', 'Review comments were sent.', fields({ sent: number })),
  event('review-approved', 'The user approved a change.', fields({}, { branch: text })),
]
