import { action, event, fields, flag, list, number, oneOf, read, text } from './shapes'

const state = oneOf('open', 'merged', 'closed')
const check = fields({ name: text, state: oneOf('waiting', 'passed', 'failed', 'skipped') }, { url: text })
const review = fields({ name: text, state: text }, { url: text, commit: text })
const comment = fields(
  { id: text, by: text, text, at: text },
  { file: text, line: number, url: text, isResolved: flag },
)
const failure = fields({ name: text, lines: list(text) }, { url: text })
const opened = fields({ address: text, url: text })

export const changeContracts = [
  read('change.facts@1', 'What is true now about one pull request.', {
    output: fields(
      { title: text, number, state, url: text, repository: text, head: text, base: text },
      {
        draft: flag,
        headCommit: text,
        mergeCommit: text,
        mergedAt: text,
        author: text,
        additions: number,
        deletions: number,
        checks: list(check),
        reviews: list(review),
        openThreads: number,
        mergeable: flag,
        missing: list(text),
      },
    ),
    timeoutSeconds: 30,
  }),
  read('change.find@1', 'Finds pull requests by ticket key or by branch.', {
    input: fields({}, { keys: list(text), repository: text, branch: text }),
    output: fields({ found: list(fields({ address: text }, { key: text })) }),
    timeoutSeconds: 60,
  }),
  read('change.carried@1', 'Which of these commits contain the merge of this pull request.', {
    input: fields({ commits: list(text) }),
    output: fields({ carriedBy: list(text) }),
    timeoutSeconds: 120,
  }),
  read('change.comments@1', 'Review comments, newest last.', {
    input: fields({}, { after: text }),
    output: fields({ comments: list(comment) }),
    timeoutSeconds: 30,
  }),
  read('change.failures@1', 'Failed checks with the log lines that matter.', {
    output: fields({ failures: list(failure) }),
    timeoutSeconds: 60,
  }),
  action('change.open@1', 'Opens a pull request for a pushed branch.', {
    input: fields({ repository: text, title: text, text, head: text, base: text }, { draft: flag }),
    output: opened,
  }),
  action('change.update@1', 'Changes the title, text or base branch.', {
    input: fields({}, { title: text, text, base: text }),
    output: opened,
  }),
  action('change.merge@1', 'Merges when every rule is met and the head commit is still the one looked at.', {
    input: fields({ headCommit: text }, { method: oneOf('merge', 'squash', 'rebase') }),
    output: fields({ mergeCommit: text }),
  }),
  event('change.changed@1', 'A pull request is different from the last time it was read.', fields({ state })),
]
