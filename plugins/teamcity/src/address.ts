import { Problem } from '../../../packages/sdk/src'

const PREFIX = 'teamcity:'
const PART_COUNT = 5

export type DeployPlace = {
  server: string
  track: string
  repository: string
  commit: string
}

export const addressOf = ({ server, track, repository, commit }: DeployPlace): string => {
  const [owner = '', name = ''] = repository.split('/')
  const parts = [server, track, owner, name, commit]
  return `${PREFIX}${parts.map(encodeURIComponent).join('/')}`
}

export const placeOf = (address: string): DeployPlace => {
  const parts = address.slice(PREFIX.length).split('/').map(decodeURIComponent)
  const [server, track = '', owner, name, commit] = parts
  if (parts.length !== PART_COUNT || !server || !owner || !name || !commit) {
    throw new Problem('invalid-input', `"${address}" is not a deploy address.`)
  }
  return { server, track, repository: `${owner}/${name}`, commit }
}
