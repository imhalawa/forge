export type Settings = {
  under: string[]
  depth: number
}

export type Row = {
  label: string
  rows?: Row[]
  [field: string]: unknown
}

export type DrawnNode = {
  address: string
  node: Row
  isOld?: boolean
  isReference?: boolean
  children?: DrawnNode[]
}

export type ShownNode = Pick<DrawnNode, 'node' | 'isOld'>
