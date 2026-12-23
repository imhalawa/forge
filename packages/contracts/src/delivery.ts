import { action, anything, event, fields, list, oneOf, read, text } from './shapes'

const choice = fields({ label: text }, { about: text })
const question = fields({ id: text, text, choices: list(choice) }, { part: text })

export const deliveryContracts = [
  read('delivery.run@1', 'The record of one ticket.', {
    output: fields({ key: text, record: anything }, { questions: list(question) }),
  }),
  read('delivery.next@1', 'What happens next, and who does it.', {
    output: fields({
      steps: list(fields({ who: oneOf('forge', 'agent', 'you'), about: text }, { part: text, skill: text })),
    }),
  }),
  action('delivery.change@1', 'One checked change to a record.', {
    input: fields({ command: text }, { argument: text, payload: anything }),
    output: fields({ record: anything }),
  }),
  action('delivery.answer@1', 'The answer of the user to an open question.', {
    input: fields({ question: text, answer: text }),
    output: anything,
  }),
  event('delivery.changed@1', 'The record of a ticket changed.', fields({}, { about: text })),
  event('delivery.asked@1', 'A question waits for the user.', question),
]
