const SECONDS_LIMIT = 100_000_000_000

export const millisecondsOf = (at: number): number => at < SECONDS_LIMIT ? at * 1000 : at

const momentOf = (at: string | number): Date => new Date(typeof at === 'number' ? millisecondsOf(at) : at)

export const clock = (at: string | number | undefined): string => {
  if (at === undefined) return ''
  return momentOf(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export const clockOrDay = (at: string | number | undefined, now = new Date()): string => {
  if (at === undefined) return ''
  const moment = momentOf(at)
  if (moment.toDateString() === now.toDateString()) return clock(at)
  return moment.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
