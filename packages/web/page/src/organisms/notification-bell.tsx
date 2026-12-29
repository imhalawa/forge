import { Popover, PopoverSurface, PopoverTrigger, Button } from '@fluentui/react-components'
import { AlertRegular, AlertUrgentRegular, InfoRegular, QuestionCircleRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { clockOrDay } from '../domain/clock'
import type { CoreEvent } from '../domain/core-event'
import { DesktopAllow } from '../molecules/desktop-allow'

type Props = { notices: CoreEvent[]; canOpen: (address: string) => boolean; onOpen: (address: string) => void }

const markOf = ({ data }: CoreEvent) => {
  if (data.kind === 'question') return { Icon: QuestionCircleRegular, words: 'Question for you' }
  if (data.urgent) return { Icon: AlertUrgentRegular, words: 'Urgent' }
  return { Icon: InfoRegular, words: 'Notification' }
}

const Words = ({ notice }: { notice: CoreEvent }) => {
  const { Icon, words } = markOf(notice)
  const choices = notice.data.choices?.map(choice => choice.label).join(', ')
  return (
    <>
      <Icon fontSize={16} aria-label={words} />
      <span className="node-text">
        <span className="lines-kept">{notice.data.text}</span>
        {choices && <span className="muted">Choices: {choices}</span>}
        <span className="muted">{clockOrDay(notice.at)}</span>
      </span>
    </>
  )
}

export const NotificationBell = ({ notices, canOpen, onOpen }: Props) => {
  const [isOpen, setIsOpen] = useState(false)
  const amount = notices.length
  const label = amount > 0 ? `Notifications, ${amount} unread` : 'Notifications'
  const open = (address: string) => {
    setIsOpen(false)
    onOpen(address)
  }

  return (
    <Popover open={isOpen} onOpenChange={(_, data) => setIsOpen(data.open)} positioning="above-end" trapFocus>
      <PopoverTrigger disableButtonEnhancement>
        <Button appearance="subtle" size="small" className="press news" aria-label={label} title={label}
          icon={<AlertRegular className={amount > 0 ? 'attention' : undefined} />}>
          {amount > 0 ? amount : undefined}
        </Button>
      </PopoverTrigger>
      <PopoverSurface className="notifications" aria-label="Notifications">
        <DesktopAllow />
        {amount === 0 && <span className="muted">No notifications since you opened this page.</span>}
        {notices.map(notice => {
          const { id, address } = notice
          if (!address || !canOpen(address)) return <div key={id} className="notice"><Words notice={notice} /></div>
          return (
            <Button key={id} appearance="subtle" className="notice" onClick={() => open(address)}>
              <Words notice={notice} />
            </Button>
          )
        })}
      </PopoverSurface>
    </Popover>
  )
}
