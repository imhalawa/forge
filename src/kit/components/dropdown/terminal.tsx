import { Pressable } from '../../primitives/pressable'
import type { Surface } from '../../surface'
import type { DropdownProps } from './types'

/** No floating menu: each press steps to the next entry. */
export function terminal(k: Surface, p: DropdownProps) {
  const chosen = p.options.find(o => o.value === p.value) ?? p.options[0]
  const label = chosen?.label ?? p.value
  const next = p.options[(p.options.findIndex(o => o.value === p.value) + 1) % p.options.length]
  return { trigger: Pressable(k, { id: p.id, label: `${label} ▸`, onPress: () => next && p.onPick(next.value), letter: p.letter }), menu: null }
}
