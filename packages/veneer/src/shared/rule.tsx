import type { Surface } from '../surface'

const LONG = 4000
const DASH = 3

// A Box height is in cells, not px, so the Svg sizes the Box.
export function rule(k: Surface, id: string, color: string, dashed = false) {
  const { rule: thickness } = k.tokens.size
  const line = dashed
    ? `<line x1="0" y1="${thickness / 2}" x2="${LONG}" y2="${thickness / 2}" stroke="${color}" stroke-width="${thickness}" stroke-dasharray="${DASH} ${DASH}"/>`
    : `<rect width="${LONG}" height="${thickness}" fill="${color}"/>`
  return (
    <k.Box key={id} flexDirection="column" width="100%" flexShrink={0} minWidth={0} overflow="hidden">
      <k.Svg source={`<svg xmlns="http://www.w3.org/2000/svg" width="${LONG}" height="${thickness}">${line}</svg>`} alt="" width={LONG} height={thickness} />
    </k.Box>
  )
}
