import { optionList } from '../../shared/option-list'
import type { Surface } from '../../surface'
import type { DropdownProps } from './types'

export const terminal = (k: Surface, p: DropdownProps) => optionList(k, p)
