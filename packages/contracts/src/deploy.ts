import { action, event, fields, list, oneOf, read, text } from './shapes'

const state = oneOf('waiting', 'queued', 'pending', 'running', 'done', 'failed')
const step = fields({ environment: text, state }, { number: text, at: text, url: text, note: text })

export const deployContracts = [
  read('deploy.facts@1', 'Where one commit is, environment by environment.', {
    output: fields({ track: text, steps: list(step) }, { commit: text, repository: text, url: text }),
    timeoutSeconds: 30,
  }),
  action('deploy.start@1', 'Starts one environment, never the next one.', {
    input: fields({ environment: text }),
    output: fields({ state }, { url: text, number: text }),
  }),
  event(
    'deploy.changed@1',
    'An environment moved on or failed.',
    fields({ environment: text, state }, { url: text }),
  ),
]
