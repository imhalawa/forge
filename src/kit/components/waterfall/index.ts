import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { WaterfallProps, WaterfallSpan } from './types'

export const Waterfall = bySurface(terminal, desktop)
