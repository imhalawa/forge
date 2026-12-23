import { expect, test } from 'bun:test'

import { queryMetric } from '../src/adapters/datadog'
import { runCheck } from '../src/contracts/run-metric-check'
import { judge, type MetricCheck } from '../src/domain/metric-check'
import type { Settings } from '../src/settings'

const check: MetricCheck = { name: 'Errors', query: 'sum:acme.errors{*}', limit: 5, compare: 'below' }

const settings = { site: 'datadoghq.eu', apiKey: 'first', applicationKey: 'second', checks: {} } satisfies Settings

test('compares the worst value with the limit', () => {
  expect(judge(check, [1, 9])).toMatchObject({ outcome: 'fails', value: 9 })
  expect(judge({ ...check, compare: 'above' }, [6, 9])).toMatchObject({ outcome: 'holds', value: 6 })
  expect(judge(check, [5])).toMatchObject({ outcome: 'fails' })
  expect(judge(check, [])).toEqual({ outcome: 'no-data', limit: 5 })
})

test('queries the api of the site and skips empty points', async () => {
  const asked: string[] = []
  const outcome = await runCheck(settings, check, 10, async url => {
    asked.push(url)
    return Response.json({ series: [{ pointlist: [[1, null], [2, 3]] }] })
  })

  expect(asked[0]).toStartWith('https://api.datadoghq.eu/api/v1/query?')
  expect(outcome).toMatchObject({ outcome: 'holds', value: 3 })
  expect(outcome.url).toStartWith('https://app.datadoghq.eu/metric/explorer?')
})

test('a refused query is a problem, not an empty answer', async () => {
  const attempt = runCheck(settings, check, 10, async () => new Response('Forbidden', { status: 403 }))

  await expect(attempt).rejects.toThrow('403')
})

test('keeps every series apart, with the time of each point', async () => {
  const answer = { series: [{ expression: 'errors', pointlist: [[2000, 3]] }, { expression: 'calls', pointlist: [] }] }
  const series = await queryMetric(settings, check.query, { from: 1, to: 2 }, async () => Response.json(answer))

  expect(series).toEqual([{ name: 'errors', points: [{ at: 2, value: 3 }] }, { name: 'calls', points: [] }])
})
