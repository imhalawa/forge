import { BAR_COLS, BAR_ROWS, scale, latest } from '../../shared/bars'
import type { Surface } from '../../surface'
import type { BarsProps } from './types'

const BLOCKS = '▁▂▃▄▅▆▇█'

export function terminal(k: Surface, p: BarsProps) {
  const { color } = k.tokens
  const rows = p.rows ?? BAR_ROWS
  const { ratio, over } = scale(p)
  const shown = latest(p)
  const cols = Array.from({ length: Math.ceil(shown.length / 2) }, (_, c) => Math.max(...shown.slice(c * 2, c * 2 + 2)))
  const lines = Array.from({ length: rows }, (_, row) => (
    <k.Text key={`bars:${p.id}:${row}`}>
      {cols.map((v, c) => {
        const filled = Math.round(ratio(v) * rows * 8) - (rows - 1 - row) * 8
        const glyph = filled <= 0 ? (p.marker !== undefined && Math.floor(p.marker / 2) === c ? '┆' : ' ') : BLOCKS[Math.min(8, filled) - 1]!
        return <k.Text key={`cell:${c}`} color={color[over(v) ? 'danger' : 'accent']}>{glyph}</k.Text>
      })}
    </k.Text>
  ))
  return <k.Box key={`bars:${p.id}`} flexDirection="column" width={p.cols ?? BAR_COLS} flexShrink={0}>{lines}</k.Box>
}
