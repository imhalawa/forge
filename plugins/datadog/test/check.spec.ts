import { expect, test } from 'bun:test'

import type { PluginContext } from '@imhalawa/forge-sdk'
import { valuesIn } from '../src/adapters/datadog-by-agent'
import { runCheck } from '../src/contracts/run-metric-check'
import { judge, type MetricCheck } from '../src/domain/metric-check'
import type { Settings } from '../src/settings'

const check: MetricCheck = { name: 'Errors', query: 'sum:acme.errors{*}', limit: 5, compare: 'below' }

const context = {
  settings: { site: 'datadoghq.eu', source: 'token', apiKey: 'first', applicationKey: 'second' },
} as PluginContext<Settings>

test('compares the worst value with the limit', () => {
  expect(judge(check, [1, 9])).toMatchObject({ outcome: 'fails', value: 9 })
  expect(judge({ ...check, compare: 'above' }, [6, 9])).toMatchObject({ outcome: 'holds', value: 6 })
  expect(judge(check, [5])).toMatchObject({ outcome: 'fails' })
  expect(judge(check, [])).toEqual({ outcome: 'no-data', limit: 5 })
})

test('queries the api of the site and skips empty points', async () => {
  const asked: string[] = []
  const outcome = await runCheck(context, check, 10, async url => {
    asked.push(url)
    return Response.json({ series: [{ pointlist: [[1, null], [2, 3]] }] })
  })

  expect(asked[0]).toStartWith('https://api.datadoghq.eu/api/v1/query?')
  expect(outcome).toMatchObject({ outcome: 'holds', value: 3 })
  expect(outcome.url).toStartWith('https://app.datadoghq.eu/metric/explorer?')
})

test('a refused query is a problem, not an empty answer', async () => {
  const attempt = runCheck(context, check, 10, async () => new Response('Forbidden', { status: 403 }))

  await expect(attempt).rejects.toThrow('403')
})

test('reads the values of a tool answer', () => {
  const result = '<JSON_DATA>\n[{"values":"1.5,,2"}]\n</JSON_DATA>'

  expect(valuesIn({ content: [{ text: result }] })).toEqual([1.5, 2])
  expect(() => valuesIn('no session')).toThrow('no session')
})
