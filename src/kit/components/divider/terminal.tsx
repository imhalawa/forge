import type { Surface } from '../../surface'
import type { DividerProps } from './types'

export const terminal = (k: Surface, p: DividerProps) =>
  p.direction === 'horizontal'
    ? <k.Box key={p.id} height={1} flexShrink={0} overflow="hidden"><k.Text color={k.tokens.color.muted} wrap="wrap">{'─'.repeat(300)}</k.Text></k.Box>
    : null
