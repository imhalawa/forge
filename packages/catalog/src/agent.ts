import { anything, command, event, fields, list, number, oneOf, query, text } from './shapes'

const state = oneOf('working', 'waiting', 'idle', 'gone')
const message = fields({ id: number, text })
const session = fields({ session: text })

export const agentDefinitions = [
  query('read-session', 'What one agent session is doing.', {
    output: fields({ state }, { since: number, note: text, title: text, folder: text }),
  }),
  query('read-session-messages', 'What is waiting for one agent session.', {
    output: fields({ messages: list(message) }),
  }),
  command('start-session', 'Starts an agent session in a folder.', {
    input: fields({ folder: text, title: text, brief: text }),
    output: fields({ address: text }),
  }),
  command('send-session-message', 'Sends a message to a session, now or when it is back.', {
    input: fields({ text }),
    output: fields({ isDelivered: { type: 'boolean' } }),
  }),
  command('stop-session', 'Stops a session.', { output: anything }),
  command('report-session-state', 'The session part tells the harness how a session is doing.', {
    input: fields({ session: text, state }, { title: text, folder: text, note: text, follows: list(text) }),
    output: anything,
  }),
  command('confirm-message-handled', 'The session part says what became of a waiting message.', {
    input: fields({ session: text, message: number }, { problem: text }),
    output: anything,
  }),
  event('session-updated', 'A session changed state.', fields({ state }, { title: text })),
  event('session-message-waiting', 'A message waits for a session.', session),
  event('agent-tool-used', 'A session used a tool.', fields(
    { tool: text },
    { input: anything, folder: text, output: text, startedAt: number },
  )),
]
