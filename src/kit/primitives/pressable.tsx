import type { Surface } from '../surface'

export type PressableProps = {
  id: string
  label: string
  onPress: () => unknown
  selected?: boolean
  letter?: string
  children?: any
  [button: string]: unknown
}

export function Pressable(k: Surface, { id, label, onPress, selected, letter, children, ...rest }: PressableProps) {
  if (k.can.draw) return <k.Button key={id} plain label={label} pressed={selected} onPress={onPress} {...rest}>{children ?? <k.Text color={selected ? k.tokens.color.accent : undefined}>{label}</k.Text>}</k.Button>
  const hotkey = letter ? k.hotkey(letter) : undefined
  return selected
    ? <k.Button key={id} variant="primary" hotkey={hotkey} label={label} onPress={onPress} {...rest} />
    : <k.Button key={id} plain hotkey={hotkey} label={label} onPress={onPress} {...rest}><k.Text color={k.tokens.color.accent} underline>{label}</k.Text></k.Button>
}
