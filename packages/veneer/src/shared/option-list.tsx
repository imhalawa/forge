import { Switcher } from '../components/switcher'
import type { DropdownProps } from '../components/dropdown/types'
import type { Surface } from '../surface'

export const optionList = (k: Surface, p: DropdownProps) => {
  const list = Switcher(k, { id: p.id, options: p.options, value: p.value, onChange: p.onPick })
  if (!p.label) return list
  return (
    <k.Box key={`dropdown:${p.id}`} flexDirection="row" alignItems="center" columnGap={1} flexWrap={k.breakpoint === 'narrow' ? 'wrap' : undefined}>
      <k.Text dimColor>{p.label}</k.Text>
      {list}
    </k.Box>
  )
}
