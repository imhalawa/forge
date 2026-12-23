import type { Core } from '../../../packages/sdk/src'

type Schema = {
  type?: string
  required?: string[]
  properties?: Record<string, unknown>
  [word: string]: unknown
}

type Contract = {
  id: string
  kind: string
  about: string
  input?: Schema
}

type InstalledPlugin = {
  isOn: boolean
  manifest?: { agentTools?: string[] }
}

const NOT_IN_A_TOOL_NAME = /[^a-zA-Z0-9_-]/g

const toolName = (contractId: string): string => contractId.replace(NOT_IN_A_TOOL_NAME, '_')

const agentContracts = async (core: Core): Promise<Contract[]> => {
  const plugins = (await core.call('plugins.list', {})) as InstalledPlugin[]
  const contracts = (await core.call('contracts', {})) as Contract[]

  const listed = new Set(plugins.filter(plugin => plugin.isOn).flatMap(plugin => plugin.manifest?.agentTools ?? []))
  return contracts.filter(contract => listed.has(contract.id))
}

const withAddress = (input: Schema = {}): Schema => ({
  ...input,
  type: 'object',
  properties: { ...input.properties, address: { type: 'string' } },
})

export const listTools = async (core: Core) => {
  const contracts = await agentContracts(core)
  return contracts.map(contract => ({
    name: toolName(contract.id),
    description: contract.about,
    inputSchema: withAddress(contract.input),
  }))
}

export const callTool = async (core: Core, name: string, argumentList: Record<string, unknown>): Promise<unknown> => {
  const contracts = await agentContracts(core)
  const contract = contracts.find(candidate => toolName(candidate.id) === name)
  if (!contract) throw new Error(`There is no tool ${name}.`)

  const { address, ...input } = argumentList
  const actionId = contract.kind === 'action' ? crypto.randomUUID() : undefined
  return core.request(contract.id, { address: address as string | undefined, input, actionId })
}
