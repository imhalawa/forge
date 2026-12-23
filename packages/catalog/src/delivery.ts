import { anything, command, event, fields, list, oneOf, query, text } from './shapes'

const choice = fields({ label: text }, { about: text })
const question = fields({ id: text, text, choices: list(choice) }, { part: text })

export const deliveryDefinitions = [
  query('read-run', 'The record of one ticket.', {
    output: fields({ key: text, record: anything }, { questions: list(question) }),
  }),
  query('list-next-actions', 'What happens next, and who does it.', {
    output: fields({
      steps: list(fields({ who: oneOf('forge', 'agent', 'you'), about: text }, { part: text, skill: text })),
    }),
  }),
  command('change-run', 'One checked change to a record.', {
    input: fields({ command: text }, { argument: text, payload: anything }),
    output: fields({ record: anything }),
  }),
  command('answer-question', 'The answer of the user to an open question.', {
    input: fields({ question: text, answer: text }),
    output: anything,
  }),
  event('run-updated', 'The record of a ticket changed.', fields({}, { about: text })),
  event('question-asked', 'A question waits for the user.', question),
]
