import type { Surface } from '../../surface'
import type { SparklineProps } from './types'

const BLOCKS = '▁▂▃▄▅▆▇█'

/** One block glyph per value, scaled between the lowest and highest (the threshold counts); a gap is a space. */
export function terminal(k: Surface, p: SparklineProps) {
  const nums = p.values.filter((v): v is number => v !== null)
  const hi = Math.max(...nums, p.threshold ?? -Infinity)
  const lo = Math.min(...nums, p.threshold ?? Infinity)
  const glyph = (v: number | null) => (v === null ? ' ' : BLOCKS[hi === lo ? 3 : Math.round(((v - lo) / (hi - lo)) * (BLOCKS.length - 1))])
  return <k.Text key={`spark:${p.id}`} color={k.tokens.color[p.role ?? 'muted']}>{p.values.map(glyph).join('')}</k.Text>
}
