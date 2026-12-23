import type { TokenOverrides } from './tokens'

type Space = number | 'xs' | 'sm' | 'md' | 'lg' | 'xl'

export type Layout = {
  margin?: Space; marginX?: Space; marginY?: Space; marginTop?: Space; marginBottom?: Space; marginLeft?: Space; marginRight?: Space
  padding?: Space; paddingX?: Space; paddingY?: Space; paddingTop?: Space; paddingBottom?: Space; paddingLeft?: Space; paddingRight?: Space
  width?: number | string; minWidth?: number | string; height?: number | string
  flexGrow?: number; flexShrink?: number; alignSelf?: 'flex-start' | 'center' | 'flex-end' | 'stretch'
}

export type Styled<P> = P & { layout?: Layout; tokens?: TokenOverrides }

export type Defaults<B> = { [N in keyof B]?: B[N] extends (p: infer P) => unknown ? Partial<P> : never }

export const combine = (base: TokenOverrides = {}, over: TokenOverrides = {}): TokenOverrides =>
  Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(over)])].map(g => [g, { ...(base as any)[g], ...(over as any)[g] }]))
