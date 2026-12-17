import type { Surface } from '../surface'

/** `child` with the control's vertical space above and below it, as Box heights. The real host rounds a fractional padding down but takes a fractional height exactly, so every bordered control ends up the same height as a TreeRow line at any cell height. */
export const lined = (k: Surface, id: string, child: any, extra: Record<string, unknown> = {}) => (
  <k.Box key={`lined:${id}`} flexDirection="column" {...extra}>
    <k.Box key={`lined-top:${id}`} height={k.tokens.size.control} flexShrink={0} />
    {child}
    <k.Box key={`lined-bottom:${id}`} height={k.tokens.size.control} flexShrink={0} />
  </k.Box>
)
