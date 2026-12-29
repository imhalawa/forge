import { AlertUrgentRegular, InfoRegular, QuestionCircleRegular } from '@fluentui/react-icons'

import { DesktopAllow } from '../molecules/desktop-allow'
import { clockOrDay } from '../domain/chat'
import type { CoreEvent } from '../domain/core-event'

const markOf = ({ name, data }: CoreEvent) => {
  if (name === 'question-asked') return { Icon: QuestionCircleRegular, words: 'Question for you' }
  if (data.urgent) return { Icon: AlertUrgentRegular, words: 'Urgent' }
  return { Icon: InfoRegular, words: 'Notice' }
}

export const NoticesPage = ({ notices }: { notices: CoreEvent[] }) => (
  <main className="sheet">
    <header className="island page-head"><h1>News</h1><span className="push" /><DesktopAllow /></header>
    {notices.length === 0 && <p className="muted panel-words">News since you opened this page shows here.</p>}
    {notices.map(notice => {
      const { Icon, words } = markOf(notice)
      const choices = notice.data.choices?.map(choice => choice.label).join(', ')
      return (
        <article key={notice.id} className="island notice">
          <Icon fontSize={20} aria-label={words} />
          <div className="node-text">
            <span className="node-title">
              <strong>{words}</strong>
              {notice.address && <span className="muted">{notice.address}</span>}
              <span className="muted">{clockOrDay(notice.at)}</span>
            </span>
            <p className="lines-kept">{notice.data.text}</p>
            {choices && <p className="muted">Choices: {choices}</p>}
          </div>
        </article>
      )
    })}
  </main>
)
