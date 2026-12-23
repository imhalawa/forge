import { fieldRow } from '../../shared/field'
import type { Surface } from '../../surface'
import type { FieldProps } from './types'

export function desktop(k: Surface, p: FieldProps) {
  return fieldRow(k, p)
}
