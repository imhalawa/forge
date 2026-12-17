import type { Surface } from '../surface'

// Box widths and padding are cells and fractional padding rounds down; only an Svg sizes in exact px.
export const spacer = (k: Surface, id: string, width: number) => width < 1 ? null : (
  <k.Svg key={`pad:${id}`} source={`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="1"/>`} alt="" width={width} height={1} />
)
