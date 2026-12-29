export type Week = { label: string; amount: number }

export type Merge = { name: string; address?: string; data: object; at: number }

const DAY = 24 * 60 * 60 * 1000
const WEEK = 7 * DAY
const WEEKS_SHOWN = 4

export const mergedEachWeek = (events: Merge[], now = Date.now()): Week[] => {
  const firstMerge = new Map<string, number>()
  for (const { name, address = '', data, at } of events) {
    const isMerge = name === 'change-updated' && (data as { state?: string }).state === 'merged'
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
