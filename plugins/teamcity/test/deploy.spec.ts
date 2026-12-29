import { describe, expect, test } from 'bun:test'

import { changedEvents } from '../src/domain/deploy'

import settingsSchema from '../settings.schema.json'
import { startWaitingDeploy } from '../src/commands/start-deploy'
import { addressOf, placeOf } from '../src/domain/deploy-address'
import type { Settings } from '../src/settings'

const server = 'teamcity.example.com'
const environments = { testing: 'Acme_Testing', production: 'Acme_Production' }

const settings: Settings = {
  servers: { [server]: { token: 'made-up' } },
  pipelines: { 'acme-api': { server, project: 'Acme', environments } },
  states: settingsSchema.properties.states.default,
}

const address = addressOf({ server, track: '', repository: 'acme/acme-api', commit: 'aaa' })
const mergedAt = new Date(Date.now() - 3_600_000).toISOString()

const fakeFetch = (buildsByType: Record<string, object[]> = {}) => {
  const posted: string[] = []
  const fetch = async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      posted.push(String(init.body))
      return Response.json({ webUrl: 'https://teamcity.example.com/queued' })
    }
    if (url.includes('/buildTypes')) return Response.json({ buildType: [] })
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

const start = (environment: string, fetch: ReturnType<typeof fakeFetch>['fetch'], carrying: string[] = []) =>
  startWaitingDeploy(settings, address, environment, mergedAt, async () => carrying, fetch)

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
    const { fetch, posted } = fakeFetch({ Acme_Testing: [passed('bbb')] })
    await expect(start('testing', fetch, ['bbb'])).rejects.toThrow('testing: it is done')
    expect(posted).toEqual([])
  })

  test('refuses to skip an environment that is not done', async () => {
    const { fetch, posted } = fakeFetch()
    await expect(start('production', fetch)).rejects.toThrow('until the deploy to testing succeeds')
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

test('words an environment that moved', () => {
  const step = { environment: 'production', state: 'done' as const }
  const facts = { track: '', commit: 'abc', repository: 'acme/widget', steps: [step] }

  expect(changedEvents('teamcity:one', undefined, facts)).toMatchObject([
    { data: { text: 'Deploy widget, production: done', show: ['activity', 'toast'] } },
  ])
})
