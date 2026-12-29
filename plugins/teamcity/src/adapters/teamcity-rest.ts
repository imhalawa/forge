import { Problem } from '@imhalawa/forge-sdk'

import type { ServerSetting, Settings } from '../settings'

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export type Connection = {
  name: string
  url: string
  token: string
  fetch: Fetch
}

const NOT_FOUND = 404
const REFUSED_STATUSES = [401, 403]

const serverOf = (settings: Settings, name: string): Required<Pick<ServerSetting, 'url'>> & ServerSetting => {
  const saved = settings.servers[name]
  return { url: saved?.url ?? `https://${name}`, token: saved?.token }
}

const tokenPage = (url: string): string => `${url}/profile.html?item=accessTokens`

export const connectionTo = (settings: Settings, name: string, fetch: Fetch): Connection => {
  const { url, token } = serverOf(settings, name)
  if (token) return { name, url, token, fetch }

  const fix = `In the TeamCity plugin's settings, set servers["${name}"].token to {"env": "TEAMCITY_TOKEN"}`
  throw new Problem('notoken', `There is no TeamCity token for ${name}.`, { fix, url: tokenPage(url) })
}

const call = async <Value>(
  { name, url, token, fetch }: Connection,
  path: string,
  body?: unknown,
): Promise<Value> => {
  const headers = { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' }
  const posted = {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
  const response = await fetch(`${url}/app/rest/${path}`, body ? posted : { headers }).catch(() => {
    throw new Problem('unreachable', `Could not reach ${name}.`)
  })

  if (REFUSED_STATUSES.includes(response.status)) {
    throw new Problem('unauthorised', `${name} rejected the token. Create a new one and save it in the TeamCity `
      + 'settings.', { url: tokenPage(url) })
  }
  if (response.status === NOT_FOUND) throw new Problem('not-found', `${name} returned HTTP 404 for ${path}.`)
  if (!response.ok) throw new Problem('unreachable', `${name} returned HTTP ${response.status}.`)

  return response.json().catch(() => {
    throw new Problem('failed', `${name} returned a response that is not JSON.`)
  }) as Promise<Value>
}

export const get = <Value>(connection: Connection, path: string): Promise<Value> => call<Value>(connection, path)

export const post = <Value>(connection: Connection, path: string, body: unknown): Promise<Value> =>
  call<Value>(connection, path, body)
