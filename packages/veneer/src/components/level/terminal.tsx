import type { Surface } from '../../surface'
import { bars } from '../../shared/level-bars'
import type { LevelProps } from './types'

const BLOCKS = '▁▂▃▄▅▆▇█'

export function terminal(k: Surface, p: LevelProps) {
  const { color } = k.tokens
  const { filled, of } = bars(p)
  return (
    <k.Box key={p.id} flexDirection="row" flexShrink={0}>
      {Array.from({ length: of }, (_, i) => (
        <k.Text key={`bar:${p.id}:${i}`} color={i < filled ? color[p.role ?? 'accent'] : color.borderStrong}>
          {BLOCKS[of === 1 ? BLOCKS.length - 1 : Math.round(1 + (BLOCKS.length - 2) * i / (of - 1))]}
        </k.Text>
      ))}
    </k.Box>
  )
}
