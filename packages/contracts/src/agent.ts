import { action, anything, event, fields, list, number, oneOf, read, text } from './shapes'

const state = oneOf('working', 'waiting', 'idle', 'gone')
const message = fields({ id: number, kind: text, text }, { input: anything })
const session = fields({ session: text })

export const agentContracts = [
  read('read-session', 'What one agent session is doing.', {
    output: fields({ state }, { since: number, note: text, title: text, folder: text }),
  }),
  read('read-session-messages', 'What is waiting for one agent session.', {
    output: fields({ messages: list(message) }),
  }),
  action('start-session', 'Starts an agent session in a folder.', {
    input: fields({ folder: text, title: text, brief: text }),
    output: fields({ address: text }),
  }),
  action('send-session-message', 'Sends a message to a session, now or when it is back.', {
    input: fields({ text }),
    output: fields({ isDelivered: { type: 'boolean' } }),
  }),
  action('stop-session', 'Stops a session.', { output: anything }),
  action('use-agent-tool', 'Runs a tool that only a live agent session can reach.', {
    input: fields({ tool: text, input: anything }),
    output: fields({ result: anything }),
    timeoutSeconds: 120,
  }),
  action('report-session-state', 'The session part tells the harness how a session is doing.', {
    input: fields({ session: text, state }, { title: text, folder: text, note: text, follows: list(text) }),
    output: anything,
  }),
  action('confirm-message-handled', 'The session part says what became of a waiting message.', {
    input: fields({ session: text, message: number }, { result: anything, problem: text }),
    output: anything,
  }),
  event('session-updated', 'A session changed state.', fields({ state }, { title: text })),
  event('session-message-waiting', 'A message waits for a session.', session),
  event('agent-tool-used', 'A session used a tool.', fields(
    { tool: text },
    { input: anything, folder: text, output: text, startedAt: number },
  )),
]
