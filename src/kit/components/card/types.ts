import type { Tone } from '../../tokens'

export type CardAction = { id: string; label: string; onPress: () => unknown; primary?: boolean; icon?: string }
export type CardCount = { tone: Tone; count: number }
export type CardIssue = { id: string; code: string; where?: string; message: string }
export type CardProps = { id: string; title: string; counts?: CardCount[]; issues?: CardIssue[]; tone?: Tone; actions?: CardAction[] }
