import type { Surface } from '../../surface'
import type { SearchFieldProps } from './types'

export function terminal(k: Surface, p: SearchFieldProps) {
  return (
    <k.Box key={`field:${p.id}`} flexGrow={1} minWidth={0}>
      <k.Input key={p.id} placeholder={p.placeholder} value={p.value} onInput={(text: string) => p.onChange(text)} onSubmit={(text: string) => p.onChange(text)} />
    </k.Box>
  )
}
