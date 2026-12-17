import type { Surface } from '../surface'

export const FILLER = Array(2).fill(' '.repeat(300)).join('\n')

// The host drops `fill`: a Button is as big as its Text. Two lines of spaces cover the press area; a line that cannot wrap is cut with a visible "…".
export function press(k: Surface, key: string, buttonProps: Record<string, unknown>, content: any, extra: Record<string, unknown> = {}) {
  return (
    <k.Box key={`press:${key}`} position="relative" flexDirection="column" {...extra}>
      {content}
      <k.Box key={`press-area:${key}`} position="absolute" top={0} bottom={0} left={0} right={0} overflow="hidden">
        <k.Button key={key} plain fill {...buttonProps}><k.Text color="transparent" wrap="wrap">{FILLER}</k.Text></k.Button>
      </k.Box>
    </k.Box>
  )
}
