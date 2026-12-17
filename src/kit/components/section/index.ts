import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { SectionProps } from './types'

export const Section = bySurface(terminal, desktop)
