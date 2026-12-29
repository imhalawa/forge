import { Popover, PopoverSurface, PopoverTrigger, Button } from '@fluentui/react-components'
import { AlertRegular, AlertUrgentRegular, InfoRegular, QuestionCircleRegular } from '@fluentui/react-icons'
import { useEffect, useState } from 'react'

import { clockOrDay } from '../domain/clock'
import type { CoreEvent } from '../domain/core-event'
import type { Layout } from '../domain/shell'
import { noticesAsked } from '../domain/shell-stores'
import { useShared } from '../hooks/use-kept'
import { PAGE_LAYOUT } from '../hooks/use-shell'
import { DesktopAllow } from '../molecules/desktop-allow'

type Props = {
  notices: CoreEvent[]
  readTo: number
  read: () => void
  onOpen: (address: string) => void
}

const markOf = ({ data }: CoreEvent) => {
  if (data.kind === 'question') return { Icon: QuestionCircleRegular, words: 'Question for you' }
  if (data.urgent) return { Icon: AlertUrgentRegular, words: 'Urgent' }
  return { Icon: InfoRegular, words: 'Notification' }
}

const Words = ({ notice, isUnread }: { notice: CoreEvent; isUnread: boolean }) => {
  const { Icon, words } = markOf(notice)
  const choices = notice.data.choices?.map(choice => choice.label).join(', ')
  return (
    <>
      <Icon fontSize={16} aria-label={words} />
      <span className="node-text">
        <span className="lines-kept" data-unread={isUnread}>{notice.data.text}</span>
        {choices && <span className="muted">Choices: {choices}</span>}
        <span className="muted">{isUnread ? `Unread, ${clockOrDay(notice.at)}` : clockOrDay(notice.at)}</span>
      </span>
    </>
  )
}

export const NotificationBell = ({ notices, readTo, read, onOpen }: Props) => {
  const [isOpen, setIsOpen] = useState(false)
  const [readBefore, setReadBefore] = useState(readTo)
  const amount = notices.filter(notice => notice.id > readTo).length
  const flip = (open: boolean) => {
    setIsOpen(open)
    if (!open) return
    setReadBefore(readTo)
    read()
  }
  const [, setLayout] = useShared<Layout>(PAGE_LAYOUT, 'page')
  useEffect(() => noticesAsked.subscribe(() => {
    setLayout('page')
    flip(true)
  }))
  const label = amount > 0 ? `Notifications, ${amount} unread` : 'Notifications'
  const open = (address: string) => {
    setIsOpen(false)
    onOpen(address)
  }

  return (
    <Popover open={isOpen} onOpenChange={(_, data) => flip(data.open)} positioning="above-end" trapFocus>
      <PopoverTrigger disableButtonEnhancement>
        <Button appearance="subtle" size="small" className="press news" aria-label={label} title={label}
          icon={<AlertRegular className={amount > 0 ? 'attention' : undefined} />}>
          {amount > 0 ? amount : undefined}
        </Button>
      </PopoverTrigger>
      <PopoverSurface className="notifications" aria-label="Notifications">
        <DesktopAllow />
        {notices.length === 0 && <span className="muted">No notifications yet.</span>}
        {notices.map(notice => {
          const { id, address } = notice
          const words = <Words notice={notice} isUnread={id > readBefore} />
          if (!address) return <div key={id} className="notice">{words}</div>
          return (
            <Button key={id} appearance="subtle" className="notice" onClick={() => open(address)}>
              {words}
            </Button>
          )
        })}
      </PopoverSurface>
    </Popover>
  )
}
