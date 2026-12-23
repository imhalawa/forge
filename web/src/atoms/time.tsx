const MINUTE = 60
const HOUR = 3_600
const DAY = 86_400

const short = (seconds: number): string => {
  const age = Date.now() / 1000 - seconds
  if (age < MINUTE) return 'now'
  if (age < HOUR) return `${Math.floor(age / MINUTE)} min`
  if (age < DAY) return `${Math.floor(age / HOUR)} h`
  return new Date(seconds * 1000).toLocaleDateString([], { day: 'numeric', month: 'short' })
}

export const fullTime = (seconds: number) => new Date(seconds * 1000).toLocaleString([], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const stamp = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export const Time = ({ at, isExact }: { at: number; isExact?: boolean }) => <time className="time" dateTime={new Date(at * 1000).toISOString()} title={fullTime(at)}>{isExact ? stamp(at) : short(at)}</time>
