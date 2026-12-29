import type { CoreEvent, Show } from './core-event'

export type Told = { id: number; at: number; address?: string; from: string; text: string; isFailed: boolean }

export type Week = { label: string; amount: number }

const DAY = 24 * 60 * 60 * 1000
const WEEK = 7 * DAY
const WEEKS_SHOWN = 4

type Facts = { state?: string; failed?: number }

export const showsIn = ({ data }: CoreEvent, place: Show): boolean =>
  !!data.text && (data.show ?? ['activity']).includes(place)

export const isNotice = (event: CoreEvent): boolean => showsIn(event, 'news') || showsIn(event, 'toast')

export const toldOf = ({ id, at, address, data }: CoreEvent): Told =>
  ({ id, at, address, from: address?.split(':')[0] ?? '', text: data.text ?? '',
    isFailed: ((data as Facts).failed ?? 0) > 0 })

export const mergedEachWeek = (events: CoreEvent[], now = Date.now()): Week[] => {
  const firstMerge = new Map<string, number>()
  for (const { name, address = '', data, at } of events) {
    const isMerge = name === 'change-updated' && (data as Facts).state === 'merged'
    if (isMerge && !firstMerge.has(address)) firstMerge.set(address, at)
  }

  const moments = [...firstMerge.values()]
  return Array.from({ length: WEEKS_SHOWN }, (_, index) => {
    const end = now - (WEEKS_SHOWN - 1 - index) * WEEK
    const amount = moments.filter(at => at > end - WEEK && at <= end).length
    const day = new Date(end - WEEK + DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    return { label: index === WEEKS_SHOWN - 1 ? 'Last 7 days' : day, amount }
  })
}
