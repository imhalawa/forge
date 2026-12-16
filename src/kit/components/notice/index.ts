import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { NoticeProps } from './types'

export const Notice = bySurface(terminal, desktop)
