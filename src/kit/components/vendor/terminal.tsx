import type { Surface } from '../../surface'
import { toneOf } from '../../vendors'
import type { VendorProps } from './types'

/** `ACME-123 title [state]`: the code in the accent, the state in its tone. */
export function terminal(k: Surface, p: VendorProps) {
  const { color, space, tone } = k.tokens
  return (
    <k.Box key={p.id} flexDirection="row" columnGap={space.gap}>
      <k.Button key={`open:${p.id}`} plain onPress={p.onOpen}><k.Text color={color.accent}>{p.code}</k.Text></k.Button>
      {p.title && <k.Text>{p.title}</k.Text>}
      {p.state && <k.Text color={color[tone[toneOf(p.vendor, p.state)].text]}>{`[${p.state}]`}</k.Text>}
    </k.Box>
  )
}
