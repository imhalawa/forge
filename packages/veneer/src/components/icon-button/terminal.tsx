import { Pressable } from '../../primitives/pressable'
import type { Surface } from '../../surface'
import type { IconButtonProps } from './types'

export const terminal = (k: Surface, p: IconButtonProps) => p.glyph
  ? <k.Button key={p.id} plain label={p.alt} onPress={p.onPress}><k.Text color={k.tokens.color.accent}>{` ${p.glyph} `}</k.Text></k.Button>
  : Pressable(k, { id: p.id, label: p.alt, onPress: p.onPress, letter: p.letter, selected: p.pressed })
