import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { type Gh, ghJson, ghOf } from '../adapters/gh-program'
import { addressOfUrl, repositoryName } from '../domain/pull-request-address'
import type { Settings } from '../settings'

export const about = 'Finds pull requests by ticket key or by branch.'
export const input = fields({}, { keys: list(text), repository: text, branch: text })
export const output = fields({ found: list(fields({ address: text }, { key: text })) })
export const timeoutSeconds = 60

type FindInput = ValueOf<typeof input>

type Row = { title: string; url: string }
type Found = { address: string; key?: string }

const KEYS_PER_SEARCH = 6
const SEARCH_LIMIT = '100'
const TICKET_KEY = /\b[A-Z][A-Z0-9]+-\d+\b/gu

const search = (gh: Gh, terms: string[], repository: string | undefined): Promise<Row[]> => {
  const where = repository ? ['--repo', repository] : []
  const args = ['search', 'prs', ...terms, ...where, '--json', 'title,url', '--limit', SEARCH_LIMIT]
  return ghJson<Row[]>(gh, args)
}

const findByKeys = async (gh: Gh, keys: string[], repository: string | undefined): Promise<Found[]> => {
  const found: Found[] = []

  for (let start = 0; start < keys.length; start += KEYS_PER_SEARCH) {
    const group = keys.slice(start, start + KEYS_PER_SEARCH)
    const terms = group.flatMap((key, index) => (index === 0 ? [key] : ['OR', key]))
    const rows = await search(gh, terms, repository)

    for (const row of rows) {
      const inTitle = new Set(row.title.match(TICKET_KEY) ?? [])
      const matching = group.filter(key => inTitle.has(key))
      found.push(...matching.map(key => ({ address: addressOfUrl(row.url), key })))
    }
  }
  return found
}

export const findByKeyOrBranch = async (gh: Gh, { keys = [], repository, branch }: FindInput) => {
  const name = repository ? repositoryName(repository) : undefined
  const byKey = await findByKeys(gh, keys, name)
  if (!branch) return { found: byKey }

  const rows = await search(gh, ['--head', branch], name)
  const byBranch = rows.map(row => ({ address: addressOfUrl(row.url) }))
  return { found: [...byKey, ...byBranch] }
}

export default ({ input, settings }: Asked<Settings, FindInput>) => findByKeyOrBranch(ghOf(settings), input)
