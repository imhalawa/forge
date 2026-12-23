import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { ConnectorBranch, ConnectorKind, ConnectorProps } from './types'

export const Connector = bySurface(terminal, desktop)
