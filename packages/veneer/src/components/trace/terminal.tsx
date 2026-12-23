import { kindOf, mark, ROLE } from '../../shared/trace'
import type { Surface } from '../../surface'
import type { TraceProps } from './types'

function message(k: Surface, p: TraceProps, e: TraceProps['entries'][number], color?: string) {
  const text = <k.Text underline={!!e.href} color={color} wrap="truncate-end">{e.text}</k.Text>
  if (!e.href) return text
  if (e.onOpen) return <k.Button key={`open:${p.id}:${e.id}`} plain label={e.text} onPress={() => e.onOpen!(e.href!)}>{text}</k.Button>
  return <k.Link key={`link:${e.id}`} href={e.href}>{text}</k.Link>
}

export function terminal(k: Surface, p: TraceProps) {
  const { color } = k.tokens
  const timeW = p.timeWidth ?? 12
  const sourceW = (p.sourceWidth ?? 12) + 1
  const rows = p.entries.flatMap((e, i) => {
    const role = color[ROLE[kindOf(e)]]
    const entry = (
      <k.Box key={`trace:${p.id}:${e.id}`} flexDirection="row">
        <k.Box width={timeW} flexShrink={0}><k.Text dimColor>{e.time}</k.Text></k.Box>
        <k.Box width={3} flexShrink={0}><k.Text color={role}>{mark(e)}</k.Text></k.Box>
        <k.Box flexGrow={1} flexShrink={1}>{message(k, p, e, kindOf(e) === 'failure' ? role : undefined)}</k.Box>
        {e.source && k.breakpoint !== 'narrow' && <k.Box width={sourceW} flexShrink={0} justifyContent="flex-end"><k.Text dimColor wrap="truncate-end">{e.source}</k.Text></k.Box>}
      </k.Box>
    )
    const next = p.entries[i + 1]
    const gap = next && (
      <k.Box key={`trace:${p.id}:${e.id}:gap`} flexDirection="row">
        <k.Box width={timeW} flexShrink={0} />
        <k.Text dimColor>{next.delta ? `│  ${next.delta}` : '┆'}</k.Text>
      </k.Box>
    )
    return [entry, gap]
  })
  return <k.Box key={`trace:${p.id}`} flexDirection="column">{rows}</k.Box>
}
