import { type Core, Problem } from '@imhalawa/forge-sdk'

import type { Window } from '../domain/metric-check'
import type { Settings } from '../settings'

type Block = { text?: string }
type Series = { values?: string }

const DATA_START = '<JSON_DATA>'
const DATA_END = '</JSON_DATA>'
const SHOWN_LENGTH = 200

const textOf = (result: unknown): string => {
  if (typeof result === 'string') return result
  const content = (result as { content?: Block[] } | null)?.content
  if (Array.isArray(content)) return content.map(block => block.text ?? '').join('\n')
  return JSON.stringify(result ?? '')
}

export const valuesIn = (result: unknown): number[] => {
  const text = textOf(result)
  const [, afterStart] = text.split(DATA_START)
  if (afterStart === undefined) {
    const shown = text.slice(0, SHOWN_LENGTH)
    throw new Problem('failed', `Datadog did not answer as expected: ${shown}`)
  }

  const [data = ''] = afterStart.split(DATA_END)
  const series = JSON.parse(data) as Series[]
  const written = series.flatMap(one => (one.values ?? '').split(','))
  const filled = written.filter(value => value.trim() !== '')
  return filled.map(Number).filter(Number.isFinite)
}

export const queryWithAgent = async (
  core: Core,
  settings: Settings,
  query: string,
  { from, to }: Window,
): Promise<number[]> => {
  const tool = `mcp__${settings.server}__get_datadog_metric`
  const input = {
    queries: [query],
    from: String(from),
    to: String(to),
    raw_data: true,
    telemetry: { intent: 'Run a stored check' },
  }
  const options = { input: { tool, input }, actionId: crypto.randomUUID() }
  const { result } = await core.request<{ result: unknown }>('use-agent-tool', options)
  return valuesIn(result)
}
