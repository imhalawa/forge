import type { Surface } from '../surface'

const LONG = 4000

// A Box height is in cells, not px, so the Svg sizes the Box.
export function rule(k: Surface, id: string, color: string) {
  const { rule: thickness } = k.tokens.size
  return (
    <k.Box key={id} flexDirection="column" width="100%" flexShrink={0} minWidth={0} overflow="hidden">
      <k.Svg source={`<svg xmlns="http://www.w3.org/2000/svg" width="${LONG}" height="${thickness}"><rect width="${LONG}" height="${thickness}" fill="${color}"/></svg>`} alt="" width={LONG} height={thickness} />
    </k.Box>
  )
}
