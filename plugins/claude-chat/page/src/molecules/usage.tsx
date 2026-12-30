import type { Session } from '@imhalawa/forge-sdk/work/session'

const COMPACT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

export const Usage = ({ session: { context, tokens } }: { session: Session }) => {
  const words = [
    ...(context === undefined ? [] : [`Context ${context}%`]),
    ...(tokens === undefined ? [] : [`${COMPACT.format(tokens)} tokens`]),
  ]
  return words.length > 0 ? <span className="muted">{words.join(', ')}</span> : null
}
