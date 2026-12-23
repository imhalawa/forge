import { toProblem } from '../../../packages/sdk/src'
import { type Connection, get } from './rest'

const NEWER_LIMIT = 1000

type Change = {
  version: string
  vcsRootInstance?: { id?: string }
}

const changesAt = async (connection: Connection, locator: string): Promise<Change[]> => {
  const path = `changes?locator=${locator}&fields=change(version,vcsRootInstance(id))`
  try {
    const found = await get<{ change?: Change[] }>(connection, path)
    return found.change ?? []
  } catch (error) {
    if (toProblem(error).code === 'not-found') return []
    throw error
  }
}

export const newerCommits = async (
  connection: Connection,
  buildTypeId: string,
  commit: string,
): Promise<Set<string>> => {
  const buildType = `buildType:(id:${buildTypeId})`
  const [merged] = await changesAt(connection, `version:${commit},${buildType}`)
  if (!merged) return new Set()

  const locator = `${buildType},sinceChange:(version:${commit},${buildType}),count:${NEWER_LIMIT}`
  const newer = await changesAt(connection, locator)
  const sameRoot = newer.filter(change => change.vcsRootInstance?.id === merged.vcsRootInstance?.id)
  return new Set(sameRoot.map(change => change.version))
}
