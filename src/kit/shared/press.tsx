import type { Surface } from '../surface'

export const FILLER = '\u00A0'.repeat(600)

// The host drops `fill`: the Button is as big as its Text, so the one-line filler wraps to cover the press area. The real host's Button keeps only Text children, so the layout stays outside it and an invisible Button covers it.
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
