import type { Surface } from '../../surface'
import { IconButton } from '../icon-button'
import type { SearchFieldProps } from './types'

/** The input is the only box. A clear button sits in a reserved slot, so the input never resizes. */
export function desktop(k: Surface, p: SearchFieldProps) {
  const { space } = k.tokens
  return (
    <k.Box key={`field:${p.id}`} flexGrow={1} minWidth={0} flexDirection="row" alignItems="center" columnGap={space.insetX}>
      <k.Box key={`input:${p.id}`} flexGrow={1} minWidth={0}>
        <k.Input key={p.id} placeholder={p.placeholder} value={p.value} onInput={(text: string) => p.onChange(text)} onSubmit={(text: string) => p.onChange(text)} />
      </k.Box>
      <k.Box key={`clear-slot:${p.id}`} width={24 / 8} flexShrink={0}>
        {p.value && IconButton(k, { id: `clear:${p.id}`, icon: 'close', alt: 'Clear', onPress: () => p.onChange('') })}
      </k.Box>
    </k.Box>
  )
}
