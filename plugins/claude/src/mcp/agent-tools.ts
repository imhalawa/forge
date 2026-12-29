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
  plugin: string
  input?: Schema
}

type InstalledPlugin = {
  id: string
  isOn: boolean
  manifest?: { agentTools?: string[] }
}

const NOT_IN_A_TOOL_NAME = /[^a-zA-Z0-9_-]/g

const toolName = (name: string): string => name.replace(NOT_IN_A_TOOL_NAME, '_')

const agentQuestions = async (core: Core): Promise<Definition[]> => {
  const plugins = (await core.call('plugins.list', {})) as InstalledPlugin[]
  const definitions = (await core.call('catalog', {})) as Definition[]

  const running = plugins.filter(plugin => plugin.isOn)
  const toolsOf = new Map(running.map(({ id, manifest }) => [id, manifest?.agentTools ?? []]))
  const allowed = definitions.filter(({ plugin, name }) => toolsOf.get(plugin)?.includes(name))
  return [...new Map(allowed.map(definition => [definition.name, definition])).values()]
}

const withAddress = (input: Schema = {}): Schema => ({
  ...input,
  type: 'object',
  properties: { ...input.properties, address: { type: 'string', description: 'What the tool acts on, such as '
    + 'jira:ACME-1, git:/path/to/folder or github:acme/acme-api/12.' } },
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
  if (!definition) throw new Error(`There is no tool named ${name}.`)

  const { address, ...input } = argumentList
  const commandId = definition.kind === 'command' ? crypto.randomUUID() : undefined
  return core.request(definition.name, { address: address as string | undefined, input, commandId })
}
