import { action, anything, event, fields, flag, list, number, oneOf, read, text } from './shapes'

const testCase = fields(
  { name: text, outcome: oneOf('passed', 'failed', 'skipped') },
  { message: text, seconds: number, file: text },
)
const totals = { passed: number, failed: number, skipped: number }

export const otherContracts = [
  read('test.results@1', 'The last test results of a working folder.', {
    output: fields({ at: number, cases: list(testCase), ...totals }, { runner: text, isOutdated: flag }),
  }),
  action('test.record@1', 'Reads a result file, or the output of a test command, and keeps the results.', {
    input: fields({ folder: text }, { file: text, command: text, output: text }),
    output: fields(totals),
  }),
  event('test.finished@1', 'A test run ended.', fields(totals)),
  read('check.run@1', 'Runs a stored check over a time window.', {
    input: fields({}, { minutes: number }),
    output: fields({ outcome: oneOf('holds', 'fails', 'no-data') }, { value: number, limit: number, url: text }),
    timeoutSeconds: 120,
  }),
  read('guide.for@1', 'The rules to follow in a file.', {
    input: fields({ path: text }, { content: text }),
    output: fields({ rules: list(fields({ title: text, text })) }),
  }),
  read('web.link@1', 'The page of forge in the browser, for one address.', {
    input: fields({}, { about: text }),
    output: fields({ url: text }),
  }),
  event('notice@1', 'Something the user should see.', fields({ text }, { urgent: flag, detail: anything })),
]
