import type { Surface } from '../surface'

export const FILLER = Array(100).fill('\u00a0').join(' ')

// The host drops `fill`: a Button is as big as its Text, and it draws "…" at the end of the last line a Text has room for. The Button sits in a box far taller than the target, so the wrapped filler always has room and no "…" is drawn; the clipped target shows only its top, which is where the Button starts.
export const TALL = 100

export const reach = (k: Surface, key: string, buttonProps: Record<string, unknown>) => (
  <k.Box key={`press-reach:${key}`} position="absolute" top={0} left={0} width="100%" height={TALL}>
    <k.Button key={key} plain fill {...buttonProps}><k.Text color="transparent" wrap="wrap">{FILLER}</k.Text></k.Button>
  </k.Box>
)

export function press(k: Surface, key: string, buttonProps: Record<string, unknown>, content: any, extra: Record<string, unknown> = {}) {
  return (
    <k.Box key={`press:${key}`} position="relative" flexDirection="column" {...extra}>
      {content}
      <k.Box key={`press-area:${key}`} position="absolute" top={0} bottom={0} left={0} right={0} overflow="hidden">
        {reach(k, key, buttonProps)}
      </k.Box>
    </k.Box>
  )
}
