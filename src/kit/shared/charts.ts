import type { ChartProps } from '../components/chart/types'
import type { HistogramProps } from '../components/histogram/types'
import { evenBuckets, niceMax, slots, type Bar, type Plot } from './plot'

export const chartPlot = (p: ChartProps): Plot => {
  const buckets = evenBuckets(p.buckets, 40)
  const shown = p.values.slice(-buckets)
  const present = shown.filter((v): v is number => v !== null)
  const last = present[present.length - 1]
  const over = p.limit !== undefined && last !== undefined && last >= p.limit
  const max = p.max ?? Math.max(p.limit !== undefined ? p.limit * 1.5 : 0, ...present, 1)
  const bars = slots(shown, buckets).map((v): Bar | null => (v === null ? null : { value: v, role: p.limit !== undefined && v >= p.limit ? 'danger' : 'accent' }))
  const marker = p.marker && { at: buckets - (shown.length - p.marker.at), label: p.marker.label }
  return {
    id: p.id, title: p.title, buckets, bars, max, hline: p.limit, alt: p.alt,
    readout: p.readout ?? (last === undefined ? undefined : `${last}${over ? `, over ${p.limit}` : ''}`),
    readoutRole: over ? 'danger' : 'muted',
    vline: marker && { at: marker.at, role: 'muted', dash: '1 3' },
    ticks: p.limit === undefined ? [{ at: 0, text: String(Math.round(max)) }, { at: 36, text: '0' }] : [{ at: Math.round(36.5 - (p.limit / max) * 36), text: String(p.limit), role: 'danger' }, { at: 36, text: '0' }],
    xlabels: [
      ...(p.from ? [{ end: 'left' as const, text: p.from }] : []),
      ...(marker ? [{ at: marker.at, text: marker.label }] : []),
      ...(p.to ? [{ end: 'right' as const, text: p.to }] : []),
    ],
  }
}

export const histogramPlot = (p: HistogramProps): Plot => {
  const buckets = evenBuckets(p.counts.length, p.counts.length)
  const counts = [...p.counts, ...Array(buckets - p.counts.length).fill(0)]
  const max = p.max ?? niceMax(Math.max(...counts, 1))
  const limitAt = p.limit === undefined ? undefined : p.limit / p.bucket
  const over = p.percentile && p.limit !== undefined && p.percentile.value > p.limit
  return {
    id: p.id, title: p.title, buckets, max, alt: p.alt, scale: true,
    bars: counts.map((v, i): Bar => ({ value: v, role: limitAt !== undefined && i >= limitAt ? 'danger' : 'accent' })),
    readout: p.percentile && `${p.percentile.label} ${p.percentile.value} ${p.unit}`,
    readoutRole: over ? 'danger' : 'muted',
    vline: limitAt === undefined ? undefined : { at: limitAt, role: 'danger', dash: '6 3' },
    ticks: [{ at: 0, text: String(Math.round(max)) }, { at: 36, text: '0' }],
    xlabels: [
      { end: 'left', text: '0' },
      ...(limitAt === undefined ? [] : [{ at: limitAt, text: String(p.limit), role: 'danger' as const }]),
      { end: 'right', text: `${buckets * p.bucket} ${p.unit}` },
    ],
  }
}
