import { action, anything, event, fields, list, number, oneOf, read, text } from './shapes'

const state = oneOf('working', 'waiting', 'idle', 'gone')
const message = fields({ id: number, kind: text, text }, { input: anything })
const session = fields({ session: text })

export const agentContracts = [
  read('agent.state@1', 'What one agent session is doing.', {
    output: fields({ state }, { since: number, note: text, title: text, folder: text }),
  }),
  read('agent.messages@1', 'What is waiting for one agent session.', {
    output: fields({ messages: list(message) }),
  }),
  action('agent.start@1', 'Starts an agent session in a folder.', {
    input: fields({ folder: text, title: text, brief: text }),
    output: fields({ address: text }),
  }),
  action('agent.send@1', 'Sends a message to a session, now or when it is back.', {
    input: fields({ text }),
    output: fields({ isDelivered: { type: 'boolean' } }),
  }),
  action('agent.stop@1', 'Stops a session.', { output: anything }),
  action('agent.tool@1', 'Runs a tool that only a live agent session can reach.', {
    input: fields({ tool: text, input: anything }),
    output: fields({ result: anything }),
    timeoutSeconds: 120,
  }),
  action('agent.report@1', 'The session part tells the harness how a session is doing.', {
    input: fields({ session: text, state }, { title: text, folder: text, note: text, follows: list(text) }),
    output: anything,
  }),
  action('agent.handled@1', 'The session part says what became of a waiting message.', {
    input: fields({ session: text, message: number }, { result: anything, problem: text }),
    output: anything,
  }),
  event('agent.changed@1', 'A session changed state.', fields({ state }, { title: text })),
  event('agent.message-waiting@1', 'A message waits for a session.', session),
  event('agent.tool-used@1', 'A session used a tool.', fields(
    { tool: text },
    { input: anything, folder: text, output: text, startedAt: number },
  )),
]
