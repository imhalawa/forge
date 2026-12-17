import type { Surface } from '../../surface'
import { optionList } from '../../shared/option-list'
import type { DropdownProps } from './types'

export function desktop(k: Surface, p: DropdownProps) {
  if (!k.Select) return optionList(k, p)
  return <k.Select key={`dropdown:${p.id}`} label={p.label} options={p.options.map(o => ({ value: o.value, label: o.label }))} value={p.value} onSelect={(value: string) => p.onPick(value)} />
}
