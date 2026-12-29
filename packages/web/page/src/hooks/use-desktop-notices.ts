import { useEffect, useRef } from 'react'

import type { CoreEvent } from '../domain/core-event'
import { showsIn } from '../domain/history'
import { noticesAsked } from '../domain/shell-stores'

export const clicked = (address: string | undefined, onOpen: (address: string) => void): void => {
  if (address) onOpen(address)
  else noticesAsked.set('bell', (noticesAsked.get('bell') ?? 0) + 1)
}

const showOnDesktop = ({ id, data }: CoreEvent, onClick: () => void) => {
  const isAway = document.hidden || !document.hasFocus()
  if (!isAway || !('Notification' in window) || Notification.permission !== 'granted') return
  const notification = new Notification('Forge', { body: data.text, tag: String(id) })
  notification.onclick = () => {
    focus()
    onClick()
    notification.close()
  }
}

export const useDesktopNotices = (notices: CoreEvent[], onOpen: (address: string) => void) => {
  const seen = useRef(new Set<number>())

  useEffect(() => {
    const fresh = notices.filter(notice => !seen.current.has(notice.id) && showsIn(notice, 'toast'))
    fresh.forEach(notice => {
      seen.current.add(notice.id)
      showOnDesktop(notice, () => clicked(notice.address, onOpen))
    })
  }, [notices, onOpen])
}
