import type { ConnectorKind } from '../connector/types'
import type { MarkProps } from '../mark/types'

export type FlowStep = Pick<MarkProps, 'shape' | 'label' | 'state' | 'alt'> & { id: string; link?: ConnectorKind }

export type FlowProps = {
  id: string
  steps: readonly FlowStep[]
  width?: number
}
