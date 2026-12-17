import type { Surface } from '../surface'
import { lined } from './lined'
import { spacer } from './spacer'

export const FILL = Symbol('fill')

export function controlRow(k: Surface, id: string, items: any[], options: { height?: boolean; pad?: number; content?: number; extra?: Record<string, unknown> } = {}) {
  const { gap } = k.tokens.size
  const pad = options.pad ?? k.tokens.size.pad
  const list = items.filter(Boolean)
  const parts = [
    spacer(k, `${id}:pad-start`, pad, options.content),
    ...list.flatMap((item, i) => {
      if (item === FILL) return [...(i > 0 ? [spacer(k, `${id}:gap:${i}`, gap)] : []), <k.Box key={`fill:${id}`} flexGrow={1} />]
      const near = i > 0 && list[i - 1] !== FILL
      return near ? [spacer(k, `${id}:gap:${i}`, gap), item] : [item]
    }),
    spacer(k, `${id}:pad-end`, pad),
  ]
  const row = <k.Box key={`row:${id}`} flexDirection="row" alignItems="center" minWidth={0}>{parts}</k.Box>
  return options.height === false ? row : lined(k, id, row, options.extra)
}

export const edge = (k: Surface, id: string, child: any) => (
  <k.Box key={`edge:${id}`} flexDirection="column">
    {spacer(k, `${id}:edge-top`, k.tokens.size.rule)}
    <k.Box flexDirection="row" alignItems="center">{spacer(k, `${id}:edge-start`, k.tokens.size.rule)}{child}{spacer(k, `${id}:edge-end`, k.tokens.size.rule)}</k.Box>
    {spacer(k, `${id}:edge-bottom`, k.tokens.size.rule)}
  </k.Box>
)
