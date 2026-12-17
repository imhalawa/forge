import type { Surface } from '../../surface'
import type { TopListProps } from './types'

const PARTS = '▏▎▍▌▋▊▉█'
const WIDTH = 12

export function terminal(k: Surface, p: TopListProps) {
  const { color } = k.tokens
  const max = Math.max(...p.items.map(i => i.value), 1)
  const name = Math.max(10, ...p.items.map(i => i.name.length))
  const rows = p.items.map(item => {
    const eighths = Math.round(((WIDTH * 8) * item.value) / max)
    const full = Math.floor(eighths / 8)
    const part = eighths % 8
    const bar = '█'.repeat(full) + (part ? PARTS[part - 1] : '')
    return (
      <k.Text key={`row:${p.id}:${item.name}`}>
        {item.name.padEnd(name)} <k.Text color={color.accent}>{bar}</k.Text>{' '.repeat(WIDTH - full - (part ? 1 : 0))} {String(item.value).padStart(5)}
      </k.Text>
    )
  })
  return (
    <k.Box key={`top:${p.id}`} flexDirection="column" flexShrink={0} width={name + WIDTH + 8}>
      <k.Box flexDirection="row" justifyContent="space-between">
        <k.Text color={color.text}>{p.title}</k.Text>
        <k.Text dimColor>{`top ${p.items.length}`}</k.Text>
      </k.Box>
      {rows}
    </k.Box>
  )
}
