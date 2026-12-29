import { isFields, unknownSchemaWords } from '../schema-checks'
import { FORGE_VERSION } from '@imhalawa/forge-sdk/version'
import { contributionProblems } from './contributes-checks'
import type { PluginPackage } from './manifest'

type Check = (plugin: PluginPackage) => string | undefined

const VIEW_QUERY = 'read-view'
const RESERVED_IDS = ['core', 'web']

const checkOwnId: Check = ({ manifest: { id } }) =>
  RESERVED_IDS.includes(id) ? `may not be called ${id}, a name Forge uses itself` : undefined

const checkSchemaWords: Check = ({ settings, definitions }) => {
  const ofDefinitions = definitions.flatMap(definition => [definition.input, definition.output])
  const schemas = [settings, ...ofDefinitions].filter(schema => schema !== undefined)
  const words = schemas.flatMap(unknownSchemaWords)
  return words.length > 0 ? `uses schema words forge does not check: ${words.join(', ')}` : undefined
}

const checkShipsDefinitions: Check = ({ manifest, definitions }) => {
  const shipped = new Set(definitions.map(definition => definition.name))
  const named = [...manifest.offers, ...(manifest.sends ?? [])]
  const missing = named.filter(id => !shipped.has(id))
  return missing.length > 0 ? `does not describe ${missing.join(', ')}` : undefined
}

const checkSettingsExplained: Check = ({ settings }) => {
  const fields = Object.entries(settings?.properties ?? {})
  const unexplained = fields.filter(([, field]) => !field.title || !field.description).map(([name]) => name)
  if (unexplained.length === 0) return undefined
  return `needs a title and a description for the settings ${unexplained.join(', ')}`
}

const checkViews: Check = ({ manifest: { views = [], offers } }) => {
  if (views.length === 0 || offers.includes(VIEW_QUERY)) return undefined
  return `has views, so it must offer ${VIEW_QUERY}`
}

const checkAgentTools: Check = ({ manifest: { agentTools = [], offers } }) => {
  const foreign = agentTools.filter(id => !offers.includes(id))
  return foreign.length > 0 ? `gives agents ${foreign.join(', ')}, which it does not offer` : undefined
}

const CHECKS = [
  checkOwnId,
  checkSchemaWords,
  checkShipsDefinitions,
  checkSettingsExplained,
  checkViews,
  checkAgentTools,
]

export const problemsOfPlugin = (plugin: PluginPackage): string[] =>
  [...CHECKS.map(check => check(plugin)).filter(problem => problem !== undefined), ...contributionProblems(plugin)]

export const needsNewerForge = (manifest: unknown): string | undefined => {
  if (!isFields(manifest) || typeof manifest.minForgeVersion !== 'string') return undefined
  const { minForgeVersion } = manifest
  try {
    return Bun.semver.order(minForgeVersion, FORGE_VERSION) > 0 ? minForgeVersion : undefined
  } catch {
    return undefined
  }
}
