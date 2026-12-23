import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { CardAction, CardCount, CardIssue, CardProps } from './types'

export const Card = bySurface(terminal, desktop)
