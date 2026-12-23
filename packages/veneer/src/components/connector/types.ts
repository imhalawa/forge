export type ConnectorKind = 'call' | 'async' | 'both' | 'replicate' | 'failing'

export type ConnectorBranch = { points: [number, number][]; label?: string }

export type ConnectorProps = {
  id: string
  points: [number, number][]
  kind?: ConnectorKind
  label?: string
  branches?: ConnectorBranch[]
  alt?: string
}
