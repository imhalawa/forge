import { isFields, unknownSchemaWords } from '../schema-checks'
import { FORGE_VERSION } from '../version'
import type { PluginPackage } from './manifest'

type Check = (plugin: PluginPackage) => string | undefined

const VIEW_CONTRACT = 'read-view'

const checkHowItRuns: Check = ({ manifest: { run, runsIn } }) => {
  const isOneOfTheTwo = (run === undefined) !== (runsIn === undefined)
  return isOneOfTheTwo ? undefined : 'needs either "run" or "runsIn", and not both'
}

const checkSchemaWords: Check = ({ settings, contracts }) => {
  const ofContracts = contracts.flatMap(contract => [contract.input, contract.output])
  const schemas = [settings, ...ofContracts].filter(schema => schema !== undefined)
  const words = schemas.flatMap(unknownSchemaWords)
  return words.length > 0 ? `uses schema words forge does not check: ${words.join(', ')}` : undefined
}

const checkShipsContracts: Check = ({ manifest, contracts }) => {
  const shipped = new Set(contracts.map(contract => contract.id))
  const named = [...manifest.offers, ...(manifest.sends ?? [])]
  const missing = named.filter(id => !shipped.has(id))
  return missing.length > 0 ? `does not ship the contracts ${missing.join(', ')}` : undefined
}

const checkSettingsExplained: Check = ({ settings }) => {
  const fields = Object.entries(settings?.properties ?? {})
  const unexplained = fields.filter(([, field]) => !field.title || !field.description).map(([name]) => name)
  if (unexplained.length === 0) return undefined
  return `needs a title and a description for the settings ${unexplained.join(', ')}`
}

const checkViews: Check = ({ manifest: { views = [], offers } }) => {
  if (views.length === 0 || offers.includes(VIEW_CONTRACT)) return undefined
  return `has views, so it must offer ${VIEW_CONTRACT}`
}

const checkAgentTools: Check = ({ manifest: { agentTools = [], offers } }) => {
  const foreign = agentTools.filter(id => !offers.includes(id))
  return foreign.length > 0 ? `gives agents ${foreign.join(', ')}, which it does not offer` : undefined
}

const CHECKS = [
  checkHowItRuns,
  checkSchemaWords,
  checkShipsContracts,
  checkSettingsExplained,
  checkViews,
  checkAgentTools,
]

export const problemsOfPlugin = (plugin: PluginPackage): string[] =>
  CHECKS.map(check => check(plugin)).filter(problem => problem !== undefined)

export const needsNewerForge = (manifest: unknown): string | undefined => {
  if (!isFields(manifest) || typeof manifest.minForgeVersion !== 'string') return undefined
  const { minForgeVersion } = manifest
  try {
    return Bun.semver.order(minForgeVersion, FORGE_VERSION) > 0 ? minForgeVersion : undefined
  } catch {
    return undefined
  }
}
