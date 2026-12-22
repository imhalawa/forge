import type { Surface } from '../../surface'
import type { DiffProps } from './types'

export const terminal = (k: Surface, p: DiffProps) => (
  <k.Client key={p.id} module="../../shared/diff-surface.tsx" props={{ ...p, note: p.note ?? '', wheel: p.wheel ?? 0 }} width="100%" height={p.rows} />
)
