import type { Surface } from '../../surface'
import type { WaterfallProps } from './types'

const CELLS = 12

export function terminal(k: Surface, p: WaterfallProps) {
  const { color } = k.tokens
  const total = Math.max(...p.spans.map(s => s.to))
  const name = 10
  const rows = p.spans.map(s => {
    const a = Math.floor((CELLS * s.from) / p.scale)
    const b = Math.min(CELLS - 1, Math.max(a, Math.floor((CELLS * s.to) / p.scale) - 1))
    const seg = ' '.repeat(a) + (a === b ? '┼' : `├${'─'.repeat(b - a - 1)}┤`) + ' '.repeat(CELLS - 1 - b)
    const depth = s.depth ?? 0
    return (
      <k.Text key={`row:${p.id}:${s.name}`}>
        {' '.repeat(depth) + s.name.padEnd(name - depth)} <k.Text color={color[s.failed ? 'danger' : 'accent']}>{seg}</k.Text>{String(s.to - s.from).padStart(6)}
      </k.Text>
    )
  })
  return (
    <k.Box key={`wf:${p.id}`} flexDirection="column" flexShrink={0} width={name + CELLS + 8}>
      <k.Box flexDirection="row" justifyContent="space-between">
        <k.Text color={color.text}>{p.title}</k.Text>
        <k.Text color={color[p.failed ? 'danger' : 'muted']}>{`${total} ${p.unit}${p.failed ? ', error' : ''}`}</k.Text>
      </k.Box>
      {rows}
      <k.Text dimColor>{' '.repeat(name + 1)}0{' '.repeat(Math.max(1, CELLS - 1 - `${p.scale} ${p.unit}`.length))}{`${p.scale} ${p.unit}`}</k.Text>
    </k.Box>
  )
}
