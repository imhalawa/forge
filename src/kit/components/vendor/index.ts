import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { VendorProps } from './types'

export const Vendor = bySurface(terminal, desktop)
