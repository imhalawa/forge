import { Icon } from '../../primitives/icon'
import { Shape } from '../../primitives/shape'
import type { Surface } from '../../surface'
import { alloc, done, figures, hasBar, label, parts } from '../../shared/meter'
import type { MeterProps } from './types'

/** One line: label, a bar column (wide only, empty when the meter has no bar so the figures line up), then the figures. A single part is an outlined track with a solid line; a split is its segments with a hairline gap, no track. Finished is a filled circle in place of both. */
export function desktop(k: Surface, p: MeterProps) {
  const { space, size, ink } = k.tokens
  const { width, height } = size.bar
  const r = height / 2
  const all = parts(k, p)
  const gap = 1
  const sizes = alloc(all.map(s => s.share), width - gap * (all.length - 1))
  let at = 0
  const marks = p.kind === 'split'
    ? all.flatMap((s, i) => {
      if (!sizes[i]) return []
      const rect = `<rect x="${at}" width="${sizes[i]}" height="${height}" rx="${r}" fill="${ink[s.role]}"/>`
      at += sizes[i]! + gap
      return [rect]
    }).join('')
    : `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${r - 0.5}" fill="none" stroke="${ink.borderStrong}"/>`
      + (all[0]!.share > 0 ? `<rect width="${Math.max(1, Math.floor(width * all[0]!.share))}" height="${height}" rx="${r}" fill="${ink[all[0]!.role]}"/>` : '')
  const finished = done(p)
  return (
    <k.Box key={p.id} flexDirection="row" alignItems="center" columnGap={space.gap}>
      {label(k, p)}
      {k.breakpoint === 'wide' && (
        <k.Box key={`bar-slot:${p.id}`} width={width / 8} flexShrink={0}>
          {hasBar(p) && !finished && Shape(k, { id: p.id, width, height, alt: p.kind, markup: marks })}
        </k.Box>
      )}
      {finished ? Icon(k, { id: `done:${p.id}`, name: 'pass', alt: 'Done', role: 'success' }) : figures(k, p)}
    </k.Box>
  )
}
