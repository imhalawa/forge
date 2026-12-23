import type { Surface } from '../surface'

type Names = { wrap: string; top: string; bottom: string }

export const inset = (k: Surface, id: string, child: any, height: number, names: Names, extra: Record<string, unknown> = {}) => (
  <k.Box key={`${names.wrap}:${id}`} flexDirection="column" {...extra}>
    <k.Box key={`${names.top}:${id}`} height={height} flexShrink={0} />
    {child}
    <k.Box key={`${names.bottom}:${id}`} height={height} flexShrink={0} />
  </k.Box>
)

// A fractional padding rounds down in the real host and a fractional height does not, so the room above and below is a Box height.
export const lined = (k: Surface, id: string, child: any, extra: Record<string, unknown> = {}) =>
  inset(k, id, child, k.tokens.size.control, { wrap: 'lined', top: 'lined-top', bottom: 'lined-bottom' }, extra)
