import type { Surface } from '../surface'

export type ShapeProps = { id: string; width: number; height: number; alt: string; markup: string; at?: { top?: number; left?: number } }

/** Inline SVG markup on surfaces that draw; nothing in the terminal. */
export function Shape(k: Surface, p: ShapeProps) {
  if (!k.can.draw) return null
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="${p.width}" height="${p.height}">${p.markup}</svg>`
  return (
    <k.Box key={`shape:${p.id}`} flexShrink={0} {...(p.at && { position: 'absolute' as const, ...p.at })}>
      <k.Svg source={source} alt={p.alt} width={p.width} height={p.height} />
    </k.Box>
  )
}
