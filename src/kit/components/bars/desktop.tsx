import { Shape } from '../../primitives/shape'
import { BAR_COLS, BAR_ROWS, scale, latest } from '../../shared/bars'
import type { Surface } from '../../surface'
import type { BarsProps } from './types'

const PITCH = 4

export function desktop(k: Surface, p: BarsProps) {
  const { ink } = k.tokens
  const W = (p.cols ?? BAR_COLS) * 8
  const H = (p.rows ?? BAR_ROWS) * 18
  const base = H - 1
  const top = 3
  const { ratio, over } = scale(p)
  const y = (v: number) => base - ratio(v) * (base - top)
  const shown = latest(p)
  const bars = shown.map((v, i) => `<path d="M${2 + PITCH * i + 0.5} ${base}V${y(v).toFixed(1)}" stroke="${over(v) ? ink.danger : ink.accent}"/>`).join('')
  const limit = p.limit === undefined ? '' : `<path d="M0 ${Math.round(y(p.limit)) + 0.5}H${W}" stroke="${ink.danger}" stroke-dasharray="6 3"/>`
  const marker = p.marker === undefined ? '' : `<path d="M${2 + PITCH * p.marker + 0.5} 0V${base}" stroke="${ink.muted}" stroke-dasharray="1 3"/>`
  const axis = `<path d="M0 ${base + 0.5}H${W}" stroke="${ink.borderStrong}"/>`
  return Shape(k, { id: `bars:${p.id}`, width: W, height: H, alt: p.alt, markup: `<g stroke-width="1" fill="none" shape-rendering="crispEdges">${marker}${limit}${bars}${axis}</g>` })
}
