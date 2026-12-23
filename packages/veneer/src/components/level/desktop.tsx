import type { Surface } from '../../surface'
import { Shape } from '../../primitives/shape'
import { bars } from '../../shared/level-bars'
import type { LevelProps } from './types'

const SIZE = 16
const FLOOR = 4

export function desktop(k: Surface, p: LevelProps) {
  const { ink } = k.tokens
  const { filled, of } = bars(p)
  const pitch = SIZE / of
  const width = Math.max(1, Math.round(pitch / 2 * 10) / 10)
  const lines = Array.from({ length: of }, (_, i) => {
    const x = (i + 0.5) * pitch
    const top = of === 1 ? 1 : SIZE - 1 - (FLOOR + (SIZE - 2 - FLOOR) * i / (of - 1))
    return `<path d="M${x} ${SIZE - 1}V${top}" stroke="${i < filled ? ink[p.role ?? 'accent'] : ink.borderStrong}" stroke-width="${width}" stroke-linecap="round"/>`
  })
  return Shape(k, { id: p.id, width: SIZE, height: SIZE, alt: p.alt, markup: `<g fill="none">${lines.join('')}</g>` })
}
