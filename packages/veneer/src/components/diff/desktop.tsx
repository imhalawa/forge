import type { Surface } from '../../surface'
import type { DiffProps } from './types'

// shortcut: the desktop reads a diff only; it takes comments once a mod needs them there.
export const desktop = (k: Surface, p: DiffProps) => (
  <k.Box key={p.id} flexDirection="column" gap={k.tokens.space.insetY}>
    <k.Text {...k.tokens.type.title}>{p.path}</k.Text>
    {p.note ? <k.Text color={k.tokens.color.muted}>{p.note}</k.Text> : <k.Code source={p.diff} path={p.path} format="diff" />}
  </k.Box>
)
