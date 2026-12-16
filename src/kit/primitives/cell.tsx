import type { Surface } from '../surface'

export type CellProps = { id: string; clip?: boolean; children: any }

/** A row slot: `clip` shrinks and hides overflow so text can truncate; otherwise it keeps its size. */
export const Cell = (k: Surface, p: CellProps) => p.clip
  ? <k.Box key={p.id} flexShrink={1} minWidth={0} overflow="hidden">{p.children}</k.Box>
  : <k.Box key={p.id} flexShrink={0}>{p.children}</k.Box>
