import { Button, Popover, PopoverSurface, PopoverTrigger } from '@fluentui/react-components'
import { AlertBadgeRegular, AlertOnRegular, AlertRegular, BroomRegular, CheckmarkCircleRegular, DismissRegular, InfoRegular, PersonAlertRegular, SettingsRegular } from '@fluentui/react-icons'
import { useEffect, useMemo, useRef, useState } from 'react'

import { isMuted } from '../../../src/state/notifications'
import type { AppOverview } from '../../../types'
import { Time } from '../atoms/time'
import { Tool } from '../atoms/tool'
import { desktopPermission } from '../library/desktop'
import { clearedUntil, isOnScreen, markCleared, markRead, type News, newsOf, readUntil } from '../library/news'

const MOST_TOASTS = 3
const LOOKS = {
  done: { icon: CheckmarkCircleRegular, tone: 'good', label: 'Done' }, waiting: { icon: PersonAlertRegular, tone: 'you', label: 'Waits on you' }, run: { icon: InfoRegular, tone: 'now', label: 'Work' },
} as const

const NewsLink = ({ news, onOpen }: { news: News; onOpen: () => void }) => {
  const { icon: Icon, tone, label } = LOOKS[news.kind]
  return (
    <a className="list-row" href={news.href} onClick={onOpen}>
      <Icon className={`node-icon ${tone}`} fontSize={20} aria-label={label} />
      <span className="list-text"><span className="news-head"><strong className="one-line">{news.title}</strong><Time at={news.at} isExact /></span><span className="two-lines">{news.text}</span></span>
    </a>
  )
}

export const NotificationCenter = ({ overview }: { overview?: AppOverview }) => {
  const [read, setRead] = useState(readUntil)
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set())
  const [isOpen, setIsOpen] = useState(false)
  const [toasts, setToasts] = useState<News[]>([])
  const [cleared, setCleared] = useState(clearedUntil)
  const [permission, setPermission] = useState(desktopPermission)
  const told = useRef<Set<string>>(undefined)
  const every = useMemo(() => (overview ? newsOf(overview) : []), [overview])
  const all = useMemo(
    () => every.filter(news => news.at > cleared && !isMuted(overview?.muted, 'app', news.topic)),
    [every, overview, cleared],
  )
  const unread = all.filter(news => news.at > read && !seen.has(news.id))

  useEffect(() => {
    if (!overview) return
    if (!told.current) { told.current = new Set(every.map(news => news.id)); return }
    const fresh = every.filter(news => !told.current!.has(news.id))
    for (const news of fresh) told.current.add(news.id)
    const isAway = document.hidden || !document.hasFocus()
    const unseen = fresh.filter(news => isAway || !isOnScreen(news))
    if (fresh.length > unseen.length) setSeen(before => new Set([...before, ...fresh.filter(news => !unseen.includes(news)).map(news => news.id)]))
    setToasts(before => {
      const current = new Set(all.map(news => news.id))
      const added = unseen.filter(news => current.has(news.id))
      const kept = [...added, ...before.filter(news => current.has(news.id))]
      return kept.length === before.length && added.length === 0 ? before : kept.slice(0, MOST_TOASTS)
    })
    if (isAway && desktopPermission() === 'granted') {
      for (const news of unseen.filter(({ topic }) => !isMuted(overview.muted, 'desktop', topic))) {
        const notification = new Notification(news.title, { body: news.text, tag: news.id })
        notification.onclick = () => { focus(); location.hash = news.href; notification.close() }
      }
    }
  }, [overview, every, all])

  const close = (id: string) => { setSeen(before => new Set([...before, id])); setToasts(before => before.filter(news => news.id !== id)) }
  const open = (isOpened: boolean) => {
    setIsOpen(isOpened)
    if (isOpened) { setToasts([]); setPermission(desktopPermission()); return }
    const newest = all[0]?.at ?? read
    markRead(newest)
    setRead(newest)
  }
  const clear = () => {
    const newest = all[0]?.at ?? cleared
    markCleared(newest)
    setCleared(newest)
  }
  return (
    <>
      <Popover open={isOpen} onOpenChange={(_event, data) => open(data.open)} positioning="below-end" trapFocus>
        <PopoverTrigger disableButtonEnhancement>
          <Button size="small" appearance="subtle" icon={unread.length > 0 ? <AlertBadgeRegular /> : <AlertRegular />} aria-label={unread.length > 0 ? `Notifications, ${unread.length} new` : 'Notifications'}>{unread.length > 0 ? unread.length : undefined}</Button>
        </PopoverTrigger>
        <PopoverSurface className="news-list" aria-label="Notifications">
          <div className="bar"><h2>Notifications</h2><span className="push" />
            {permission === 'default' && <Tool icon={<AlertOnRegular />} label="Also show them on my desktop while this page is in the background" text="Desktop" onPress={() => { void Notification.requestPermission().then(setPermission) }} />}
            {all.length > 0 && <Tool icon={<BroomRegular />} label="Clear all notifications" text="Clear" onPress={clear} />}
            <Tool icon={<SettingsRegular />} label="Choose your notifications" onPress={() => { open(false); location.hash = '#/settings/notifications' }} />
          </div>
          {all.length === 0 ? <p className="muted">Nothing yet.</p> : <div className="news-rows">{all.map(news => <div key={news.id} className={unread.includes(news) ? 'unread' : undefined}><NewsLink news={news} onOpen={() => open(false)} /></div>)}</div>}
        </PopoverSurface>
      </Popover>
      <div className="toasts" role="status">
        {toasts.map(news => <div key={news.id} className="toast card"><NewsLink news={news} onOpen={() => close(news.id)} /><Tool icon={<DismissRegular />} label="Close" onPress={() => close(news.id)} /></div>)}
      </div>
    </>
  )
}
