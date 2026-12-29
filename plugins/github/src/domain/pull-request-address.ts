import { Problem } from '@imhalawa/forge-sdk'

export type PullRequestPlace = {
  repository: string
  number: number
  url: string
}

const PREFIX = 'github:'
const PART_COUNT = 3
const PULL_REQUEST_PATH = /^\/([^/]+)\/([^/]+)\/pull\/(\d+)/u
const REMOTE_PATH = /^(?:git@[^:]+:|ssh:\/\/git@[^/]+\/|https:\/\/[^/]+\/)?([^/:]+\/[^/]+?)(?:\.git)?\/?$/u

export const isPullRequestAddress = (address: string): boolean => address.startsWith(PREFIX)

export const placeOf = (address: string, host: string): PullRequestPlace => {
  const parts = address.slice(PREFIX.length).split('/')
  const [owner, name, number] = parts
  if (parts.length !== PART_COUNT || !owner || !name || !Number(number)) {
    throw new Problem('invalid-input', `"${address}" is not a pull request address.`)
  }
  const repository = `${owner}/${name}`
  const url = `https://${host}/${repository}/pull/${number}`
  return { repository, number: Number(number), url }
}

export const addressOfUrl = (url: string): string => {
  const match = PULL_REQUEST_PATH.exec(new URL(url.trim()).pathname)
  if (!match) throw new Problem('failed', `"${url}" is not a pull request URL.`)
  const [, owner, name, number] = match
  return `${PREFIX}${owner}/${name}/${number}`
}

export const repositoryName = (remote: string): string => {
  const match = REMOTE_PATH.exec(remote.trim())
  if (!match?.[1]) throw new Problem('invalid-input', `"${remote}" is not a repository name. Use owner/name, such `
    + 'as acme/acme-api.')
  return match[1]
}
