export type TestRun = {
  at: number
  passed: number
  skipped: number
  isOutdated: boolean
  failures: { name: string; message?: string }[]
}

export const countsOf = ({ passed, skipped, failures }: TestRun): string => {
  const failed = failures.length > 0 ? [`${failures.length} failed`] : []
  return [...failed, `${passed} passed`, ...(skipped > 0 ? [`${skipped} skipped`] : [])].join(', ')
}

export const whenOf = ({ at }: TestRun, now = Date.now()): string => {
  const time = new Date(at)
  const clock = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (time.toDateString() === new Date(now).toDateString()) return clock
  return `${time.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${clock}`
}
