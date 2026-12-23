import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { TextLinkProps } from './types'

export const TextLink = bySurface(terminal, desktop)
