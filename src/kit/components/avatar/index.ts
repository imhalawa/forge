import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { AvatarProps, AvatarReview } from './types'

export const Avatar = bySurface(terminal, desktop)
