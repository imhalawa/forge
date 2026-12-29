import type { Week } from '../domain/history'
import { type Standing as StandingName } from '../domain/work-item'
import { Standing } from '../atoms/standing'

const TALLEST_PIXELS = 96
const WIDEST_PERCENT = 100

export const WeekChart = ({ weeks }: { weeks: Week[] }) => {
  const most = Math.max(1, ...weeks.map(week => week.amount))
  return (
    <ul className="week-chart">
      {weeks.map(({ label, amount }) => (
        <li key={label}>
          <span className="week-bar">
            <span>{amount}</span>
            <span className="bar-fill" style={{ height: (amount / most) * TALLEST_PIXELS }} />
          </span>
          <span className="muted">{label}</span>
        </li>
      ))}
    </ul>
  )
}

export type StandingAmount = { standing: StandingName; amount: number }

export const StandingChart = ({ amounts }: { amounts: StandingAmount[] }) => {
  const most = Math.max(1, ...amounts.map(({ amount }) => amount))
  return (
    <ul className="standing-chart">
      {amounts.map(({ standing, amount }) => (
        <li key={standing}>
          <Standing standing={standing} />
          <span className="bar-track">
            <span className="bar-fill" style={{ width: `${(amount / most) * WIDEST_PERCENT}%` }} />
          </span>
          <span>{amount}</span>
        </li>
      ))}
    </ul>
  )
}
