import { AlertUrgentRegular, InfoRegular, QuestionCircleRegular } from '@fluentui/react-icons'

import { Empty } from '../atoms/empty'
import { DesktopAllow } from '../molecules/desktop-allow'
import type { CoreEvent } from '../domain/core-event'

const MILLISECONDS_PER_SECOND = 1_000
const SECONDS_LIMIT = 100_000_000_000

const markOf = ({ name, data }: CoreEvent) => {
  if (name === 'question-asked') return { Icon: QuestionCircleRegular, words: 'Question for you' }
  if (data.urgent) return { Icon: AlertUrgentRegular, words: 'Urgent' }
  return { Icon: InfoRegular, words: 'Notice' }
}

const timeOf = (at: number): string => {
  const milliseconds = at < SECONDS_LIMIT ? at * MILLISECONDS_PER_SECOND : at
  return new Date(milliseconds).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export const NoticesPage = ({ notices }: { notices: CoreEvent[] }) => (
  <main className="page">
    <div className="page-head"><h1>News</h1><span className="push" /><DesktopAllow /></div>
    {notices.length === 0 && <Empty title="Nothing new">News since you opened this page show here.</Empty>}
    {notices.map(notice => {
      const { Icon, words } = markOf(notice)
      const choices = notice.data.choices?.map(choice => choice.label).join(', ')
      return (
        <article key={notice.id} className="card notice">
          <Icon fontSize={20} aria-label={words} />
          <div className="node-text">
            <span className="node-title">
              <strong>{words}</strong>
              {notice.address && <span className="muted">{notice.address}</span>}
              <span className="muted">{timeOf(notice.at)}</span>
            </span>
            <p className="lines-kept">{notice.data.text}</p>
            {choices && <p className="muted">Choices: {choices}</p>}
          </div>
        </article>
      )
    })}
  </main>
)
