import { Pressable } from '../../primitives/pressable'
import type { Surface } from '../../surface'
import type { ActionProps } from './types'

/** The primary action is a primary button, the rest underlined links with their hotkey letter. */
export const terminal = (k: Surface, p: ActionProps) =>
  Pressable(k, { id: p.id, label: p.label, onPress: p.onPress, selected: p.primary, letter: p.letter })
