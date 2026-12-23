import type { Check, Outcome } from './types'

export const judge = ({ compare, limit }: Check, values: number[]): Outcome => {
  if (values.length === 0) return { outcome: 'no-data', limit }

  const isBelow = compare === 'below'
  const worst = values.reduce((kept, value) => (isBelow ? Math.max(kept, value) : Math.min(kept, value)))
  const isHolding = isBelow ? worst < limit : worst > limit
  return { outcome: isHolding ? 'holds' : 'fails', value: worst, limit }
}
