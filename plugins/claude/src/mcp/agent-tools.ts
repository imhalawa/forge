import type { Core } from '@imhalawa/forge-sdk'

type Schema = {
  type?: string
  required?: string[]
  properties?: Record<string, unknown>
  [word: string]: unknown
}

type Definition = {
  name: string
  kind: string
  about: string
  input?: Schema
}

type InstalledPlugin = {
  isOn: boolean
  manifest?: { agentTools?: string[] }
}

const NOT_IN_A_TOOL_NAME = /[^a-zA-Z0-9_-]/g

const toolName = (name: string): string => name.replace(NOT_IN_A_TOOL_NAME, '_')

const agentQuestions = async (core: Core): Promise<Definition[]> => {
  const plugins = (await core.call('plugins.list', {})) as InstalledPlugin[]
  const definitions = (await core.call('catalog', {})) as Definition[]

  const listed = new Set(plugins.filter(plugin => plugin.isOn).flatMap(plugin => plugin.manifest?.agentTools ?? []))
  return definitions.filter(definition => listed.has(definition.name))
}

const withAddress = (input: Schema = {}): Schema => ({
  ...input,
  type: 'object',
  properties: { ...input.properties, address: { type: 'string' } },
})

export const listTools = async (core: Core) => {
  const definitions = await agentQuestions(core)
  return definitions.map(definition => ({
    name: toolName(definition.name),
    description: definition.about,
    inputSchema: withAddress(definition.input),
  }))
}

export const callTool = async (core: Core, name: string, argumentList: Record<string, unknown>): Promise<unknown> => {
  const definitions = await agentQuestions(core)
  const definition = definitions.find(candidate => toolName(candidate.name) === name)
  if (!definition) throw new Error(`There is no tool ${name}.`)

  const { address, ...input } = argumentList
  const commandId = definition.kind === 'command' ? crypto.randomUUID() : undefined
  return core.request(definition.name, { address: address as string | undefined, input, commandId })
}
