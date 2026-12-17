import { textInput } from '../../shared/text-input'
import type { Surface } from '../../surface'
import type { TextFieldProps } from './types'

export function desktop(k: Surface, p: TextFieldProps) {
  return textInput(k, p)
}
