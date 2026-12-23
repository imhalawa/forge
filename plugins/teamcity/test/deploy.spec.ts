import { describe, expect, test } from 'bun:test'

import manifest from '../forge.json'
import { addressOf, placeOf } from '../src/address'
import { startDeploy } from '../src/start'
import type { Settings } from '../src/types'

const server = 'teamcity.example.com'
const environments = { testing: 'Acme_Testing', production: 'Acme_Production' }

const settings: Settings = {
  servers: { [server]: { token: 'made-up' } },
  pipelines: { 'acme-api': { server, project: 'Acme', environments } },
  states: manifest.settings.properties.states.default,
}

const address = addressOf({ server, track: '', repository: 'acme/acme-api', commit: 'aaa' })
const mergedAt = new Date(Date.now() - 3_600_000).toISOString()

const fakeFetch = (buildsByType: Record<string, object[]> = {}, newer: string[] = []) => {
  const posted: string[] = []
  const fetch = async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      posted.push(String(init.body))
      return Response.json({ webUrl: 'https://teamcity.example.com/queued' })
    }
    if (url.includes('/buildTypes')) return Response.json({ buildType: [] })
    if (url.includes('/changes')) {
      const versions = url.includes('sinceChange') ? newer : ['aaa']
      return Response.json({ change: versions.map(version => ({ version, vcsRootInstance: { id: '1' } })) })
    }
    const isQueue = url.includes('/buildQueue')
    const type = Object.keys(buildsByType).find(id => url.includes(id)) ?? ''
    return Response.json({ build: isQueue ? [] : (buildsByType[type] ?? []) })
  }
  return { fetch, posted }
}

const passed = (version: string) => ({
  number: '1',
  state: 'finished',
  status: 'SUCCESS',
  revisions: { revision: [{ version }] },
})

const start = (environment: string, fetch: ReturnType<typeof fakeFetch>['fetch']) =>
  startDeploy(settings, address, environment, mergedAt, fetch)

describe('deploy.start', () => {
  test('queues only the waiting environment', async () => {
    const { fetch, posted } = fakeFetch({ Acme_Testing: [passed('aaa')] })
    expect(await start('production', fetch)).toEqual({
      state: 'queued',
      url: 'https://teamcity.example.com/queued',
    })
    expect(posted).toEqual(['{"buildType":{"id":"Acme_Production"}}'])
  })

  test('refuses an environment a later commit already carried', async () => {
    const { fetch, posted } = fakeFetch({ Acme_Testing: [passed('bbb')] }, ['bbb'])
    await expect(start('testing', fetch)).rejects.toThrow('testing is done')
    expect(posted).toEqual([])
  })

  test('refuses to skip an environment that is not done', async () => {
    const { fetch, posted } = fakeFetch()
    await expect(start('production', fetch)).rejects.toThrow('testing is not done yet')
    expect(posted).toEqual([])
  })

  test('refuses an unknown environment', async () => {
    const { fetch } = fakeFetch()
    await expect(start('moon', fetch)).rejects.toThrow('no environment')
  })
})

describe('address', () => {
  test('keeps parts with slashes apart', () => {
    const place = { server, track: 'web/eu', repository: 'acme/acme-api', commit: 'aaa' }
    expect(placeOf(addressOf(place))).toEqual(place)
  })
})
