import { Pressable } from '../../primitives/pressable'
import type { Surface } from '../../surface'
import type { IconButtonProps } from './types'

export const terminal = (k: Surface, p: IconButtonProps) => Pressable(k, { id: p.id, label: p.alt, onPress: p.onPress, letter: p.letter, selected: p.pressed })
