import { Problem, type PluginContext } from '../../../packages/sdk/src'
import { agentApi } from './agent-api'
import { tokenApi } from './token-api'
import type { JiraApi, Settings } from './types'

const READ_ONLY = 'Jira is read from the old Forge store, which cannot change tickets.'
const HOW_TO_CHANGE = 'Set the Jira setting "source" to "agent" or "token".'

export const jiraApi = ({ core, settings }: PluginContext<Settings>): JiraApi => {
  if (settings.source === 'token') return tokenApi(settings)
  if (settings.source === 'agent') return agentApi(core, settings)
  throw new Problem('refused', READ_ONLY, { fix: HOW_TO_CHANGE })
}
