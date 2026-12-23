import { action, event, fields, list, oneOf, read, text } from './shapes'

const stage = oneOf('todo', 'doing', 'done')
const written = fields({ address: text }, { url: text })

export const workContracts = [
  read('read-ticket', 'One ticket.', {
    output: fields({ key: text, title: text, status: text }, { stage, url: text, parent: text, type: text }),
  }),
  read('find-tickets', 'Finds tickets by key or by text.', {
    input: fields({}, { keys: list(text), text }),
    output: fields({ addresses: list(text) }),
    timeoutSeconds: 30,
  }),
  read('list-ticket-statuses', 'The statuses a ticket can move to.', {
    output: fields({ statuses: list(fields({ name: text }, { stage })) }),
    timeoutSeconds: 30,
  }),
  action('create-ticket', 'Creates a ticket.', {
    input: fields({ title: text, project: text }, { text, parent: text, type: text }),
    output: written,
  }),
  action('update-ticket', 'Changes the title or text of a ticket.', {
    input: fields({}, { title: text, text }),
    output: written,
  }),
  action('move-ticket', 'Moves a ticket to a status the user agreed to.', {
    input: fields({ status: text, userAnswer: text }),
    output: fields({ status: text }),
  }),
  event('ticket-updated', 'A ticket was read again and is different.', fields({}, { status: text, stage })),
]
